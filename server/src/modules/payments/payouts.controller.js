import crypto from 'crypto'
import mongoose from 'mongoose'
import Application from '../applications/models/application.model.js'
import Transaction from '../transactions/models/transaction.model.js'
import PaymentLock from '../transactions/models/payment-lock.model.js'
import { createNotification } from '../notifications/notifications.controller.js'
import { logActivity } from '../activitylogs/activitylogs.controller.js'
import { createPaymongoLink, createPaypalOrder } from './gateway.js'
import { markSuccess, peso } from './payments.controller.js'
import PaymentQr from './models/payment-qr.model.js'
import { QR_METHOD, QR_LABEL } from './qr.controller.js'
import { roundFilter } from './rounds.js'
import PayoutAccount from './models/payout-account.model.js'
import { GATEWAY_METHODS } from './payout.service.js'

const METHODS = ['GCASH', 'MAYA', 'PAYPAL', 'QR_GCASH', 'QR_MAYA', 'QR_PAYPAL', 'QR_OTHER', 'MOCK_GCASH', 'MOCK_BANK_TRANSFER', 'MOCK_CARD']
const ACTIVE = ['PENDING', 'SUCCESS']
const MAX_AMOUNT = 1_000_000
const genRef = () => `ML-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`

const startGatewayPayment = async ({ method, amount, referenceNumber }) => {
    const description = `MICROLAUNCH payment - ${referenceNumber}`
    if (method.startsWith('QR_')) return { provider: 'WORKER_QR', checkoutUrl: null, referenceId: referenceNumber, status: 'PENDING', rawResponse: { note: 'Waiting for the employer to scan the worker\'s QR code and confirm they sent the payment.' } }
    const isMock = method.startsWith('MOCK') || (!process.env.PAYMONGO_SECRET_KEY && ['GCASH', 'MAYA'].includes(method)) || (!process.env.PAYPAL_CLIENT_ID && method === 'PAYPAL')
    if (isMock) return { provider: 'MOCK_GATEWAY', checkoutUrl: null, referenceId: referenceNumber, status: 'SUCCESS', rawResponse: { note: 'Simulated. No real funds moved.', processedAt: new Date().toISOString() } }
    if (method === 'PAYPAL') return createPaypalOrder({ amount, description, referenceNumber })
    return createPaymongoLink({ amount, description, method, metadata: { referenceNumber } })
}

/**
 * EMPLOYER: pays a worker whose completed work the employer has verified.
 * The system creates the transaction, tracks its status, and records the worker's earnings once payment is confirmed.
 */
export const payWorker = async (req, res) => {
    let txId = null, claimedAppId = null
    try {
        const { applicationId, method } = req.body
        const amount = Math.round(Number(req.body.amount) * 100) / 100
        if (!METHODS.includes(method)) return res.status(400).json({ message: 'Invalid payment method' })
        if (!(amount > 0) || amount > MAX_AMOUNT) return res.status(400).json({ message: `Enter an amount between 1 and ${MAX_AMOUNT.toLocaleString('en-PH')}` })
        if (!mongoose.isValidObjectId(applicationId)) return res.status(404).json({ message: 'Application not found' })
        const app = await Application.findById(String(applicationId)).populate('sideHustleId', 'title employerId').populate('userId', 'name')
        if (!app || !app.userId || String(app.sideHustleId?.employerId) !== String(req.user._id)) return res.status(404).json({ message: 'Application not found' })
        if (app.applicationStatus !== 'COMPLETED') return res.status(409).json({ message: 'Verify the worker\'s submitted work before paying. Only verified, completed work can be paid.' })
        if (await Transaction.exists({ applicationId: app._id, ...roundFilter(app.round), status: { $in: ACTIVE } })) return res.status(409).json({ message: 'This work was already paid or a payment is in progress.' })
        // Paying by QR means paying the worker's own uploaded QR code, so it has to exist first
        let qr = null
        if (String(method).startsWith('QR_')) { qr = await PaymentQr.findOne({ userId: app.userId._id }).select('provider').lean(); if (!qr) return res.status(409).json({ message: `${app.userId.name} has not uploaded a payment QR code yet. Ask them to add one on their profile.` }) }
        // PayPal, GCash and Maya pay into the platform first, so the worker needs somewhere for MICROLAUNCH to send the money
        if (GATEWAY_METHODS.includes(method) && !(await PayoutAccount.exists({ userId: app.userId._id }))) {
            await createNotification({ userId: app.userId._id, notificationType: 'PAYMENT', title: 'Add your payout account', message: `The employer is ready to pay you for "${app.sideHustleId.title}". Add your payout account on your profile so MICROLAUNCH can send you the money.`, link: '/app/profile' })
            return res.status(409).json({ message: `${app.userId.name} has not added a payout account yet, so there is nowhere to send the money. We asked them to add one. You can pay again once they have.` })
        }
        // The unique index on PaymentLock lets exactly one request through, even for simultaneous clicks or two open tabs
        await PaymentLock.init()
        try { await PaymentLock.create({ applicationId: app._id }); claimedAppId = app._id }
        catch (e) { if (e?.code === 11000) return res.status(409).json({ message: 'This work was already paid or a payment is in progress.' }); throw e }

        const t = await Transaction.create({ userId: app.userId._id, employerId: req.user._id, applicationId: app._id, round: app.round || 1, method: qr ? QR_METHOD[qr.provider] : method, amount, referenceNumber: genRef(), status: 'PENDING' })
        txId = t._id
        const gr = await startGatewayPayment(t)
        t.provider = gr.provider; t.gatewayReferenceId = gr.referenceId; t.checkoutUrl = gr.checkoutUrl || null; t.simulatedGatewayResponse = gr.rawResponse
        if (gr.status === 'SUCCESS') await markSuccess(t, gr.rawResponse)
        else {
            await t.save()
            await createNotification({ userId: app.userId._id, notificationType: 'PAYMENT', title: 'Payment started', message: qr ? `The employer is paying ${peso(amount)} for "${app.sideHustleId.title}" to your ${QR_LABEL[qr.provider]} QR code. It will be recorded here once they confirm.` : `The employer started a payment of ${peso(amount)} for "${app.sideHustleId.title}". It will be confirmed here once it goes through.` })
        }
        await logActivity({ adminId: req.user._id, activity: `Employer started payment ${t.referenceNumber} (${peso(amount)}) to ${app.userId.name}`, module: 'TRANSACTIONS' })
        return res.status(201).json({ message: t.status === 'SUCCESS' ? 'Payment confirmed' : 'Payment started', properties: { transaction: t, checkoutUrl: t.checkoutUrl } })
    } catch (error) {
        // A gateway failure leaves nothing half-created: the employer can simply try again
        if (txId) await Transaction.deleteOne({ _id: txId, status: 'PENDING' }).catch(() => {})
        if (claimedAppId) await PaymentLock.deleteOne({ applicationId: claimedAppId }).catch(() => {})
        console.error('[Payments]', error?.response?.data || error.message)
        return res.status(error?.response ? 502 : 500).json({ message: error?.response ? 'Payment gateway error, nothing was charged: ' + error.message : error.message })
    }
}
