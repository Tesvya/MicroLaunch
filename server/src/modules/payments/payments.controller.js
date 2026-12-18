import crypto from 'crypto'
import IncomeEntry from '../income/models/income-entry.model.js'
import Transaction from '../transactions/models/transaction.model.js'
import PaymentLock from '../transactions/models/payment-lock.model.js'
import Application from '../applications/models/application.model.js'
import SideHustle from '../sidehustles/models/side-hustle.model.js'
import { createNotification } from '../notifications/notifications.controller.js'
import { publicClientUrl } from '../../shared/utils/urls.js'
import { capturePaypalOrder, retrievePaymongoLink, getPaypalOrder } from './gateway.js'
import { releasePayout } from './payout.service.js'

export const peso = (n) => `\u20b1${Number(n).toLocaleString('en-PH')}`

/**
 * A confirmed payment: marks the transaction paid and records the worker's earnings automatically
 * (one PLATFORM income entry per transaction, so a repeated webhook or status check can never double-count).
 */
export const markSuccess = async (t, rawResponse) => {
    t.status = 'SUCCESS'; t.simulatedGatewayResponse = rawResponse; t.completedAt = new Date(); await t.save()
    let title = 'Side-hustle payment'
    if (t.applicationId) {
        const app = await Application.findById(t.applicationId).select('sideHustleId').lean()
        const listing = app ? await SideHustle.findById(app.sideHustleId).select('title').lean() : null
        if (listing) title = listing.title
        const entry = await IncomeEntry.findOneAndUpdate(
            { transactionId: t._id },
            { $setOnInsert: { userId: t.userId, sideHustleId: app?.sideHustleId || null, title, amountEarned: t.amount, status: 'COMPLETED', payoutStatus: 'PAID', source: 'PLATFORM', applicationId: t.applicationId, transactionId: t._id, completedAt: new Date(), notes: `Paid by the employer (ref ${t.referenceNumber})` } },
            { upsert: true, new: true }
        )
        if (!t.incomeEntryId && entry) { t.incomeEntryId = entry._id; await t.save() }
    } else if (t.incomeEntryId) await IncomeEntry.updateOne({ _id: t.incomeEntryId }, { $set: { payoutStatus: 'PAID' } })
    await createNotification({ userId: t.userId, notificationType: 'PAYMENT', title: 'Payment received', message: `The employer paid you ${peso(t.amount)} for "${title}" (${t.referenceNumber}). It was added to your Income Tracker automatically.` })
    await releasePayout(t) // gateway payments land in the platform account, so send the worker's money on
    if (t.employerId) await createNotification({ userId: t.employerId, notificationType: 'PAYMENT', title: 'Payment confirmed', message: `Your payment of ${peso(t.amount)} for "${title}" (${t.referenceNumber}) was confirmed.` })
}

// Job seekers never see the checkout link: the employer is the one who pays.
export const forUser = (t) => { const o = t.toObject(); delete o.checkoutUrl; delete o.simulatedGatewayResponse; return o }

/** Asks the payment provider (the source of truth) for the current state of a pending transaction and updates it. */
export const refreshFromProvider = async (t) => {
    if (t.status !== 'PENDING' || !t.gatewayReferenceId) return t
    let result = null
    if (t.provider === 'PAYMONGO') result = await retrievePaymongoLink(t.gatewayReferenceId)
    else if (t.provider === 'PAYPAL') {
        const o = await getPaypalOrder(t.gatewayReferenceId)
        result = o.status === 'APPROVED' ? await capturePaypalOrder(t.gatewayReferenceId) : { status: o.status === 'COMPLETED' ? 'SUCCESS' : 'PENDING', rawResponse: o }
    }
    if (result?.status === 'SUCCESS') await markSuccess(t, result.rawResponse)
    return t
}

// PayPal sends the buyer here when they press "Return to merchant" / cancel. The unpaid order is closed so the employer can start a
// fresh payment (for example with a different PayPal account) instead of being sent back to the same checkout.
export const cancelPaypal = async (req, res) => {
    const site = publicClientUrl()
    try {
        const t = req.query.token ? await Transaction.findOne({ gatewayReferenceId: String(req.query.token), provider: 'PAYPAL', status: 'PENDING' }) : null
        if (t) {
            const claimed = await Transaction.findOneAndUpdate({ _id: t._id, status: 'PENDING' }, { $set: { status: 'FAILED', completedAt: new Date() } }, { new: true })
            if (claimed && t.applicationId) await PaymentLock.deleteOne({ applicationId: t.applicationId }).catch(() => {})
        }
    } catch (error) { console.error('[PayPal cancel]', error.message) }
    return res.redirect(`${site}/employer/payments?paypal=cancel`)
}

// PayPal sends the buyer's browser here after they approve. We capture the money, then send them back to the site.
export const capturePaypal = async (req, res) => {
    const site = publicClientUrl()
    try {
        const orderId = req.query.token
        if (!orderId) return res.redirect(`${site}/employer/payments?paypal=cancel`)
        const t = await Transaction.findOne({ gatewayReferenceId: String(orderId), provider: 'PAYPAL' })
        if (!t) return res.redirect(`${site}/employer/payments?paypal=cancel`)
        if (t.status === 'PENDING') {
            const result = await capturePaypalOrder(orderId)
            if (result.status === 'SUCCESS') await markSuccess(t, result.rawResponse)
        }
        return res.redirect(`${site}/employer/payments?paypal=success&ref=${encodeURIComponent(t.referenceNumber)}`)
    } catch (error) { console.error('[PayPal capture]', error?.response?.data || error.message); return res.redirect(`${site}/employer/payments?paypal=cancel`) }
}

/**
 * PayMongo webhook. Verifies the signature against the RAW body, then re-checks the payment with PayMongo itself
 * rather than trusting the payload, so a forged or oddly-shaped event can never mark a payment as paid.
 */
export const paymongoWebhook = async (req, res) => {
    try {
        const rawBody = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : JSON.stringify(req.body || {})
        const secret = process.env.PAYMONGO_WEBHOOK_SECRET
        if (secret) {
            const parts = Object.fromEntries(String(req.headers['paymongo-signature'] || '').split(',').map((kv) => { const i = kv.indexOf('='); return [kv.slice(0, i).trim(), kv.slice(i + 1).trim()] }))
            const provided = parts.li || parts.te // li = live-mode signature, te = test-mode signature (the unused one is empty)
            const expected = crypto.createHmac('sha256', secret).update(`${parts.t}.${rawBody}`).digest('hex')
            if (!parts.t || !provided || provided.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(expected))) return res.status(400).json({ message: 'Invalid signature' })
        }
        let event
        try { event = JSON.parse(rawBody) } catch { return res.status(400).json({ message: 'Invalid payload' }) }
        const attrs = event?.data?.attributes
        if (attrs?.type === 'link.payment.paid') {
            const candidates = new Set([attrs.data?.id, ...(JSON.stringify(attrs.data || {}).match(/link_[A-Za-z0-9]+/g) || [])].filter(Boolean))
            for (const linkId of candidates) {
                const t = await Transaction.findOne({ gatewayReferenceId: linkId, provider: 'PAYMONGO', status: 'PENDING' })
                if (t) { await refreshFromProvider(t); break }
            }
        }
        return res.status(200).json({ received: true })
    } catch (error) { console.error('[Webhook]', error?.response?.data || error.message); return res.status(500).json({ message: 'Webhook processing failed' }) }
}

export const verifyPayment = async (req, res) => {
    try {
        const role = req.user.roleId?.name
        const own = role === 'ADMIN' ? {} : role === 'EMPLOYER' ? { employerId: req.user._id } : { userId: req.user._id }
        const t = await Transaction.findOne({ _id: req.params.id, ...own })
        if (!t) return res.status(404).json({ message: 'Transaction not found' })
        await refreshFromProvider(t)
        return res.status(200).json({ properties: { transaction: role === 'EMPLOYER' ? t.toObject() : forUser(t) } })
    } catch (error) { return res.status(500).json({ message: 'Could not verify payment: ' + (error?.response?.data?.errors?.[0]?.detail || error.message) }) }
}

export const listMyTransactions = async (req, res) => {
    try { return res.status(200).json({ properties: { transactions: await Transaction.find({ userId: req.user._id }).select('-checkoutUrl -simulatedGatewayResponse').populate('incomeEntryId', 'title').populate({ path: 'applicationId', select: 'sideHustleId', populate: { path: 'sideHustleId', select: 'title' } }).sort({ createdAt: -1 }) } }) }
    catch (error) { return res.status(500).json({ message: error.message }) }
}

export const listEmployerTransactions = async (req, res) => {
    try { return res.status(200).json({ properties: { transactions: await Transaction.find({ employerId: req.user._id }).select('-simulatedGatewayResponse').populate('userId', 'name email').populate({ path: 'applicationId', select: 'sideHustleId', populate: { path: 'sideHustleId', select: 'title' } }).sort({ createdAt: -1 }) } }) }
    catch (error) { return res.status(500).json({ message: error.message }) }
}
/** ADMIN: read-only monitoring of every payment. */
export const listAllTransactions = async (_req, res) => {
    try { return res.status(200).json({ properties: { transactions: await Transaction.find().select('-checkoutUrl -simulatedGatewayResponse').populate('userId', 'name email').populate('employerId', 'name email').populate({ path: 'applicationId', select: 'sideHustleId', populate: { path: 'sideHustleId', select: 'title' } }).sort({ createdAt: -1 }).limit(300) } }) }
    catch (error) { return res.status(500).json({ message: error.message }) }
}
