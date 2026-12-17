import Payout from './models/payout.model.js'
import PayoutAccount from './models/payout-account.model.js'
import { createPaypalPayout, getPaypalPayout, createPaymongoTransfer, getPaymongoTransfer } from './gateway.js'
import { createNotification, notifyAdmins } from '../notifications/notifications.controller.js'
import { logActivity } from '../activitylogs/activitylogs.controller.js'

// After an employer's payment through PayPal, GCash or Maya is confirmed, the money is in the platform's account. This sends it on
// to the worker's payout account. QR payments (employer to worker directly) and the simulated demo payment need no payout.
export const GATEWAY_METHODS = ['PAYPAL', 'GCASH', 'MAYA']
export const PROVIDER_LABEL = { PAYPAL: 'PayPal', GCASH: 'GCash', MAYA: 'Maya' }
const peso = (n) => `\u20b1${Number(n).toLocaleString('en-PH')}`
const isLive = (provider) => provider === 'PAYPAL'
    ? Boolean(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET)
    : Boolean(process.env.PAYMONGO_SECRET_KEY && process.env.PAYMONGO_WALLET_NUMBER)

/** Hides most of an email or mobile number for screens other than the owner's. */
export const maskDestination = (provider, d) => {
    const s = String(d || '')
    if (!s) return ''
    if (provider === 'PAYPAL') { const [u, host = ''] = s.split('@'); return `${u.slice(0, 2)}***@${host}` }
    return `${s.slice(0, 4)}***${s.slice(-3)}`
}

const finish = async (p, patch) => {
    const saved = await Payout.findOneAndUpdate({ _id: p._id }, { $set: { ...patch, updatedAt: new Date() } }, { new: true })
    if (patch.status === 'SENT' && p.status !== 'SENT') {
        await createNotification({ userId: p.workerId, notificationType: 'PAYMENT', title: 'Payout sent', message: `MICROLAUNCH sent ${peso(p.amount)} to your ${PROVIDER_LABEL[p.provider] || 'payout account'} (${p.referenceNumber}).` })
        await logActivity({ adminId: p.workerId, activity: `Payout ${p.referenceNumber} (${peso(p.amount)}) sent via ${p.provider}${patch.mode === 'SIMULATED' ? ' (simulated)' : ''}`, module: 'TRANSACTIONS' })
    }
    if (patch.status === 'FAILED' && p.status !== 'FAILED') {
        await createNotification({ userId: p.workerId, notificationType: 'PAYMENT', title: 'Payout delayed', message: `We could not send your ${peso(p.amount)} payout yet (${p.referenceNumber}). An administrator will retry it. Check that your payout account details are correct.` })
        await notifyAdmins({ title: 'Payout failed', message: `Payout ${p.referenceNumber} (${peso(p.amount)}) could not be sent: ${patch.failureReason || 'unknown reason'}.`, link: '/admin/payouts', notificationType: 'PAYMENT' })
    }
    return saved
}

/** Sends a PENDING payout. Only one caller can claim it, so a repeated click or webhook never pays twice. */
export const sendPayout = async (payout) => {
    const claimed = await Payout.findOneAndUpdate({ _id: payout._id, status: 'PENDING' }, { $set: { status: 'PROCESSING', updatedAt: new Date() }, $inc: { attempts: 1 } }, { new: true })
    if (!claimed) return payout
    try {
        if (!isLive(claimed.provider)) return await finish(claimed, { status: 'SENT', mode: 'SIMULATED', gatewayReferenceId: claimed.referenceNumber, sentAt: new Date(), failureReason: '' })
        const note = `MICROLAUNCH payment ${claimed.referenceNumber}`
        const r = claimed.provider === 'PAYPAL'
            ? await createPaypalPayout({ receiver: claimed.destination, amount: claimed.amount, note, senderBatchId: claimed.referenceNumber })
            : await createPaymongoTransfer({ provider: claimed.provider, number: claimed.destination, name: claimed.accountName, amount: claimed.amount, description: note })
        return await finish(claimed, { mode: 'LIVE', gatewayReferenceId: r.referenceId || '', status: 'PROCESSING', failureReason: '' })
    } catch (error) {
        const reason = String(error?.response?.data?.message || error?.response?.data?.errors?.[0]?.detail || error.message || 'Unknown error').slice(0, 300)
        console.error('[Payout]', claimed.referenceNumber, error?.response?.data || error.message)
        return await finish(claimed, { status: 'FAILED', failureReason: reason })
    }
}

/** Asks the provider whether a payout that was handed over has arrived. */
export const refreshPayout = async (payout) => {
    if (payout.status !== 'PROCESSING' || payout.mode !== 'LIVE' || !payout.gatewayReferenceId) return payout
    try {
        const r = payout.provider === 'PAYPAL' ? await getPaypalPayout(payout.gatewayReferenceId) : await getPaymongoTransfer(payout.gatewayReferenceId)
        if (r.status === 'SENT') return await finish(payout, { status: 'SENT', sentAt: new Date(), failureReason: '' })
        if (r.status === 'FAILED') return await finish(payout, { status: 'FAILED', failureReason: String(r.reason || 'The provider reported a failure').slice(0, 300) })
        return payout
    } catch (error) { console.error('[Payout refresh]', payout.referenceNumber, error?.response?.data || error.message); return payout }
}

/** Called when a gateway payment is confirmed. Creates the payout once and sends it. Never throws. */
export const releasePayout = async (t) => {
    try {
        if (!GATEWAY_METHODS.includes(t.method)) return null
        const account = await PayoutAccount.findOne({ userId: t.userId }).lean()
        const payout = await Payout.findOneAndUpdate({ transactionId: t._id }, { $setOnInsert: {
            transactionId: t._id, applicationId: t.applicationId || null, round: t.round || 1, workerId: t.userId, employerId: t.employerId || null,
            referenceNumber: `PO-${String(t.referenceNumber).replace(/^ML-/, '')}`, amount: t.amount, currency: 'PHP',
            provider: account?.provider || '', accountName: account?.accountName || '', destination: account?.destination || '', status: account ? 'PENDING' : 'WAITING'
        } }, { upsert: true, new: true })
        if (payout.status === 'WAITING') {
            await createNotification({ userId: t.userId, notificationType: 'PAYMENT', title: 'Add your payout account', message: `${peso(t.amount)} is ready to be sent to you (${payout.referenceNumber}). Add your payout account on your profile and we will send it.` })
            return payout
        }
        return payout.status === 'PENDING' ? await sendPayout(payout) : payout
    } catch (error) { console.error('[Payout release]', error.message); return null }
}

/** Puts a payout back in the queue with the worker's CURRENT payout account, then sends it. */
export const requeuePayout = async (payout, account) => {
    const reset = await Payout.findOneAndUpdate({ _id: payout._id, status: { $in: ['WAITING', 'FAILED'] } }, { $set: { status: 'PENDING', provider: account.provider, accountName: account.accountName, destination: account.destination, failureReason: '', mode: '', gatewayReferenceId: '', updatedAt: new Date() } }, { new: true })
    return reset ? sendPayout(reset) : payout
}

/** When a worker adds or changes a payout account, any money waiting for it is released. */
export const releaseWaitingPayouts = async (userId, account) => {
    const waiting = await Payout.find({ workerId: userId, status: 'WAITING' })
    for (const p of waiting) await requeuePayout(p, account)
    return waiting.length
}
