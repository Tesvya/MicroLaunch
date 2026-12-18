import crypto from 'crypto'
import mongoose from 'mongoose'
import Application from '../applications/models/application.model.js'
import Transaction from '../transactions/models/transaction.model.js'
import PaymentLock from '../transactions/models/payment-lock.model.js'
import EmployerProfile from '../employers/models/employer-profile.model.js'
import User from '../auth/models/user.model.js'
import { createNotification } from '../notifications/notifications.controller.js'
import { logActivity } from '../activitylogs/activitylogs.controller.js'
import { publicClientUrl } from '../../shared/utils/urls.js'
import { markSuccess, peso, refreshFromProvider } from './payments.controller.js'
import PaymentQr from './models/payment-qr.model.js'
import { QR_METHOD, QR_LABEL } from './qr.controller.js'
import { roundFilter } from './rounds.js'

// QR demo checkout. The employer gets a QR code; scanning it opens an approval page (the "customer's phone").
// Approving it confirms the payment exactly like a real gateway callback would: the transaction is marked paid and the
// worker's earnings are recorded automatically. No real money moves, and every screen says so.

const EXPIRES_MS = Number(process.env.DEMO_PAYMENT_MINUTES || 30) * 60 * 1000
const BRAND = { QR_GCASH: 'GCash', QR_MAYA: 'Maya', QR_PAYPAL: 'PayPal' }
const TOKEN = /^[a-f0-9]{36}$/

const ACTIVE = ['PENDING', 'SUCCESS']
const MAX_AMOUNT = 1_000_000
const genRef = () => `ML-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`

export const demoEnabled = () => process.env.DEMO_PAYMENTS !== 'false'

export const startDemoPayment = async ({ method, amount, referenceNumber }) => {
    const token = crypto.randomBytes(18).toString('hex')
    return {
        provider: 'DEMO_QR', checkoutUrl: `${publicClientUrl()}/demo-pay/${token}`, referenceId: token, status: 'PENDING',
        rawResponse: { note: 'Demo checkout. No real funds move.', method: BRAND[method], amount, referenceNumber, expiresAt: new Date(Date.now() + EXPIRES_MS).toISOString() }
    }
}

const expiresAt = (t) => new Date(t.createdAt.getTime() + EXPIRES_MS)
const find = (token) => (TOKEN.test(String(token)) ? Transaction.findOne({ provider: 'DEMO_QR', gatewayReferenceId: String(token) }) : null)

/** Frees the work item so the employer can try again. Only for a payment that never completed. */
const release = async (t, status) => {
    const claimed = await Transaction.findOneAndUpdate({ _id: t._id, status: 'PENDING' }, { $set: { status, completedAt: new Date() } }, { new: true })
    if (!claimed) return null
    if (t.applicationId) await PaymentLock.deleteOne({ applicationId: t.applicationId }).catch(() => {})
    return claimed
}

/** PUBLIC: what the approval page shows. Reveals only what a payer needs to see. */
export const getDemoPayment = async (req, res) => {
    try {
        const t = await find(req.params.token)
        if (!t) return res.status(404).json({ message: 'This payment link is not valid.' })
        const [worker, profile, employer] = await Promise.all([User.findById(t.userId).select('name').lean(), EmployerProfile.findOne({ userId: t.employerId }).select('businessName').lean(), User.findById(t.employerId).select('name').lean()])
        const expired = t.status === 'PENDING' && Date.now() > expiresAt(t).getTime()
        return res.status(200).json({ properties: { payment: {
            brand: BRAND[t.method] || 'Wallet', requestedBy: t.requestedBy || 'EMPLOYER', amount: t.amount, referenceNumber: t.referenceNumber,
            payer: profile?.businessName || employer?.name || 'Employer', payee: worker?.name || 'Worker',
            status: expired ? 'EXPIRED' : t.status, expiresAt: expiresAt(t), completedAt: t.completedAt || null
        } } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}

/** PUBLIC: the payer approves on their phone. Safe to press twice. */
export const confirmDemoPayment = async (req, res) => {
    try {
        const t0 = await find(req.params.token)
        if (!t0) return res.status(404).json({ message: 'This payment link is not valid.' })
        if (t0.status === 'SUCCESS') return res.status(200).json({ message: 'Already paid', properties: { status: 'SUCCESS' } })
        if (t0.status !== 'PENDING') return res.status(409).json({ message: 'This payment was cancelled. Ask the employer to start a new one.' })
        if (Date.now() > expiresAt(t0).getTime()) return res.status(410).json({ message: 'This payment link expired. Ask the employer to start a new one.' })
        // Claim it atomically so two scans or a double tap can never record the earnings twice
        const t = await Transaction.findOneAndUpdate({ _id: t0._id, status: 'PENDING' }, { $set: { status: 'SUCCESS', completedAt: new Date() } }, { new: true })
        if (!t) return res.status(200).json({ message: 'Already paid', properties: { status: 'SUCCESS' } })
        await markSuccess(t, { note: 'Demo payment approved on the payer\'s device. No real funds moved.', method: BRAND[t.method], approvedAt: new Date().toISOString() })
        await logActivity({ adminId: t.employerId, activity: `Demo payment ${t.referenceNumber} (${peso(t.amount)}) approved`, module: 'TRANSACTIONS' }).catch(() => {})
        return res.status(200).json({ message: 'Payment approved', properties: { status: 'SUCCESS' } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}

/** PUBLIC: the payer declines on their phone. */
export const declineDemoPayment = async (req, res) => {
    try {
        const t = await find(req.params.token)
        if (!t) return res.status(404).json({ message: 'This payment link is not valid.' })
        if (t.status !== 'PENDING') return res.status(409).json({ message: t.status === 'SUCCESS' ? 'This payment was already approved.' : 'This payment is already closed.' })
        const closed = await release(t, 'FAILED')
        if (closed && t.requestedBy === 'WORKER') await createNotification({ userId: t.userId, notificationType: 'PAYMENT', title: 'Payment request declined', message: `Your payment request ${t.referenceNumber} was declined. Check the amount with the employer, then request again.`, link: '/app/applications' })
        else if (closed) await createNotification({ userId: t.employerId, notificationType: 'PAYMENT', title: 'Payment declined', message: `The demo payment ${t.referenceNumber} was declined. You can start a new payment for the same work.` }).catch(() => {})
        return res.status(200).json({ message: 'Payment declined', properties: { status: 'FAILED' } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}

/**
 * WORKER: asks to be paid for work the employer already verified. The system makes the QR code; the employer scans it
 * and approves. Same payment record, same one-payment-per-work lock and same automatic earnings as every other payment.
 */
export const requestWorkerPayment = async (req, res) => {
    let claimed = null, txId = null
    try {
        const { applicationId } = req.body
        const amount = Math.round(Number(req.body.amount) * 100) / 100
        if (!(amount > 0) || amount > MAX_AMOUNT) return res.status(400).json({ message: `Enter an amount between 1 and ${MAX_AMOUNT.toLocaleString('en-PH')}` })
        if (!mongoose.isValidObjectId(applicationId)) return res.status(404).json({ message: 'Application not found' })
        const app = await Application.findOne({ _id: String(applicationId), userId: req.user._id }).populate('sideHustleId', 'title employerId payType payAmountMin payAmountMax')
        if (!app || !app.sideHustleId) return res.status(404).json({ message: 'Application not found' })
        if (app.applicationStatus !== 'COMPLETED') return res.status(409).json({ message: 'You can request payment after the employer verifies your finished work.' })
        const l = app.sideHustleId
        // The payment goes to the worker's own uploaded QR code, so they must have uploaded one
        const qr = await PaymentQr.findOne({ userId: req.user._id }).select('provider').lean()
        if (!qr) return res.status(409).json({ message: 'Upload your payment QR code on your profile first. The employer scans it to pay you.' })
        const method = QR_METHOD[qr.provider]
        // A fixed-price job has one agreed price; for other pay types the employer sees the amount before approving and can decline
        if (l.payType === 'FIXED' && l.payAmountMax > 0 && (amount < l.payAmountMin || amount > l.payAmountMax)) return res.status(400).json({ message: `This job pays a fixed amount between ₱${l.payAmountMin} and ₱${l.payAmountMax}.` })
        if (await Transaction.exists({ applicationId: app._id, ...roundFilter(app.round), status: { $in: ACTIVE } })) return res.status(409).json({ message: 'This work was already paid or a payment is in progress.' })
        await PaymentLock.init()
        try { await PaymentLock.create({ applicationId: app._id }); claimed = app._id }
        catch (e) { if (e?.code === 11000) return res.status(409).json({ message: 'This work was already paid or a payment is in progress.' }); throw e }
        const referenceNumber = genRef()
        const gr = { provider: 'WORKER_QR', referenceId: referenceNumber, checkoutUrl: null, rawResponse: { note: 'Waiting for the employer to scan the worker\'s QR code and confirm they sent the payment.' } }
        const t = await Transaction.create({ userId: req.user._id, employerId: l.employerId, applicationId: app._id, round: app.round || 1, method, amount, referenceNumber, status: 'PENDING', requestedBy: 'WORKER', provider: gr.provider, gatewayReferenceId: gr.referenceId, checkoutUrl: gr.checkoutUrl, simulatedGatewayResponse: gr.rawResponse })
        txId = t._id
        await createNotification({ userId: l.employerId, notificationType: 'PAYMENT', title: 'Payment requested', message: `${req.user.name} requested ${peso(amount)} for "${l.title}" (${referenceNumber}). Open Payments to see their ${QR_LABEL[qr.provider]} QR code, scan it with your wallet app, send the money, then confirm.`, link: '/employer/payments' })
        const out = t.toObject(); delete out.simulatedGatewayResponse
        return res.status(201).json({ message: 'Payment requested', properties: { transaction: { ...out, expiresAt: gr.rawResponse.expiresAt } } })
    } catch (error) {
        if (txId) await Transaction.deleteOne({ _id: txId, status: 'PENDING' }).catch(() => {})
        if (claimed) await PaymentLock.deleteOne({ applicationId: claimed }).catch(() => {})
        return res.status(500).json({ message: error.message })
    }
}

/** Withdraw a QR payment that is still waiting (employer: any; worker: only one they requested). */
export const cancelDemoPayment = async (req, res) => {
    try {
        const isWorker = req.user.roleId?.name === 'USER'
        const t = await Transaction.findOne(isWorker ? { _id: req.params.id, userId: req.user._id, requestedBy: 'WORKER' } : { _id: req.params.id, employerId: req.user._id })
        if (t && !isWorker && t.provider === 'PAYPAL') { // an employer who started a PayPal checkout and wants to start over
            if (t.status !== 'PENDING') return res.status(409).json({ message: t.status === 'SUCCESS' ? 'This payment is already paid and cannot be cancelled.' : 'This payment is already closed.' })
            try { await refreshFromProvider(t) } catch (e) { console.error('[Cancel PayPal]', e.message) } // never close an order PayPal already took money for
            const closedPaypal = await release(t, 'FAILED')
            if (!closedPaypal) return res.status(409).json({ message: 'This payment was just completed.' })
            return res.status(200).json({ message: 'Payment cancelled. You can start a new one.', properties: { transaction: closedPaypal } })
        }
        if (!t || !['DEMO_QR', 'WORKER_QR'].includes(t.provider)) return res.status(404).json({ message: 'Payment not found' })
        if (t.status !== 'PENDING') return res.status(409).json({ message: t.status === 'SUCCESS' ? 'This payment is already paid and cannot be cancelled.' : 'This payment is already closed.' })
        const closed = await release(t, 'FAILED')
        if (!closed) return res.status(409).json({ message: 'This payment was just completed.' })
        if (!isWorker && t.requestedBy === 'WORKER') await createNotification({ userId: t.userId, notificationType: 'PAYMENT', title: 'Payment request declined', message: `The employer closed your payment request ${t.referenceNumber}. Check the amount with them, then request again.`, link: '/app/applications' }).catch(() => {})
        return res.status(200).json({ message: 'Payment cancelled', properties: { transaction: closed } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}
