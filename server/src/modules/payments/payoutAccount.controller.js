import PayoutAccount from './models/payout-account.model.js'
import Payout from './models/payout.model.js'
import { releaseWaitingPayouts, refreshPayout, requeuePayout, maskDestination, PROVIDER_LABEL } from './payout.service.js'
import { logActivity } from '../activitylogs/activitylogs.controller.js'

// The worker's payout account: where MICROLAUNCH sends their money after an employer's payment is confirmed.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
/** Returns the cleaned destination, or null when it does not look right for the provider. */
export const cleanDestination = (provider, raw) => {
    const v = String(raw || '').trim()
    if (provider === 'PAYPAL') return EMAIL.test(v) && v.length <= 120 ? v.toLowerCase() : null
    const digits = v.replace(/[\s-]/g, '')
    const m = digits.match(/^(?:\+?63|0)(9\d{9})$/)
    return m ? `0${m[1]}` : null
}
const mine = (a) => (a ? { provider: a.provider, providerLabel: PROVIDER_LABEL[a.provider], accountName: a.accountName, destination: a.destination, updatedAt: a.updatedAt } : null)
/** What an employer or admin sees: the label and a masked destination, never the full email or number. */
export const accountSummaryFor = async (userIds) => {
    const rows = await PayoutAccount.find({ userId: { $in: userIds } }).select('userId provider accountName destination').lean()
    return new Map(rows.map((a) => [String(a.userId), { provider: a.provider, providerLabel: PROVIDER_LABEL[a.provider], accountName: a.accountName, hint: maskDestination(a.provider, a.destination) }]))
}
const payoutView = (p, full = false) => ({ _id: p._id, referenceNumber: p.referenceNumber, amount: p.amount, currency: p.currency, status: p.status, mode: p.mode, provider: p.provider, providerLabel: PROVIDER_LABEL[p.provider] || '', accountName: p.accountName, destination: full ? p.destination : maskDestination(p.provider, p.destination), failureReason: p.failureReason, attempts: p.attempts, round: p.round, sentAt: p.sentAt, createdAt: p.createdAt, applicationId: p.applicationId, transactionId: p.transactionId, workerId: p.workerId, employerId: p.employerId })

export const getMyPayoutAccount = async (req, res) => {
    try { return res.status(200).json({ properties: { payoutAccount: mine(await PayoutAccount.findOne({ userId: req.user._id }).lean()) } }) }
    catch (error) { return res.status(500).json({ message: error.message }) }
}

export const saveMyPayoutAccount = async (req, res) => {
    try {
        const provider = String(req.body.provider || '').toUpperCase()
        if (!PROVIDER_LABEL[provider]) return res.status(400).json({ message: 'Choose PayPal, GCash or Maya.' })
        const accountName = String(req.body.accountName || '').trim().slice(0, 80)
        if (accountName.length < 2) return res.status(400).json({ message: 'Enter the name on the account.' })
        const destination = cleanDestination(provider, req.body.destination)
        if (!destination) return res.status(400).json({ message: provider === 'PAYPAL' ? 'Enter the email address of your PayPal account.' : `Enter your ${PROVIDER_LABEL[provider]} mobile number, for example 0917 123 4567.` })
        const account = await PayoutAccount.findOneAndUpdate({ userId: req.user._id }, { $set: { provider, accountName, destination, updatedAt: new Date() } }, { upsert: true, new: true, setDefaultsOnInsert: true })
        const released = await releaseWaitingPayouts(req.user._id, account)
        await logActivity({ adminId: req.user._id, activity: `${req.user.name} saved a ${PROVIDER_LABEL[provider]} payout account`, module: 'TRANSACTIONS' })
        return res.status(200).json({ message: released ? 'Payout account saved. The money that was waiting is being sent.' : 'Payout account saved', properties: { payoutAccount: mine(account), released } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}

export const deleteMyPayoutAccount = async (req, res) => {
    try {
        if (await Payout.exists({ workerId: req.user._id, status: { $in: ['PENDING', 'PROCESSING'] } })) return res.status(409).json({ message: 'A payout is on its way to this account. You can change the account after it arrives, or replace it with a different one.' })
        await PayoutAccount.deleteOne({ userId: req.user._id })
        return res.status(200).json({ message: 'Payout account removed' })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}

/** The worker's own payouts. Anything handed to the provider is re-checked so the status is current. */
export const listMyPayouts = async (req, res) => {
    try {
        let rows = await Payout.find({ workerId: req.user._id }).sort({ createdAt: -1 }).limit(100)
        rows = await Promise.all(rows.map((p) => (p.status === 'PROCESSING' ? refreshPayout(p) : p)))
        return res.status(200).json({ properties: { payouts: rows.map((p) => payoutView(p, true)) } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}

/** ADMIN: every payout, newest first. */
export const listAllPayouts = async (req, res) => {
    try {
        const status = ['WAITING', 'PENDING', 'PROCESSING', 'SENT', 'FAILED'].includes(req.query.status) ? req.query.status : null
        let rows = await Payout.find(status ? { status } : {}).sort({ createdAt: -1 }).limit(200).populate('workerId', 'name email').populate('employerId', 'name email').lean()
        const docs = rows.map((p) => ({ ...p, workerName: p.workerId?.name || 'Deleted user', workerEmail: p.workerId?.email || '', employerName: p.employerId?.name || '', workerId: p.workerId?._id, employerId: p.employerId?._id }))
        const totals = { sent: 0, open: 0, failed: 0 }
        for (const p of docs) { if (p.status === 'SENT') totals.sent += p.amount; else if (p.status === 'FAILED') totals.failed += p.amount; else totals.open += p.amount }
        return res.status(200).json({ properties: { payouts: docs.map((p) => ({ ...payoutView(p, true), workerName: p.workerName, workerEmail: p.workerEmail, employerName: p.employerName })), totals } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}

export const retryPayout = async (req, res) => {
    try {
        const p = await Payout.findById(req.params.id)
        if (!p) return res.status(404).json({ message: 'Payout not found' })
        if (!['FAILED', 'WAITING'].includes(p.status)) return res.status(409).json({ message: 'Only a failed or waiting payout can be retried.' })
        const account = await PayoutAccount.findOne({ userId: p.workerId }).lean()
        if (!account) return res.status(409).json({ message: 'The worker has no payout account yet.' })
        const result = await requeuePayout(p, account)
        await logActivity({ adminId: req.user._id, activity: `Retried payout ${p.referenceNumber}`, module: 'TRANSACTIONS' })
        return res.status(200).json({ message: result.status === 'FAILED' ? 'The retry failed again' : 'Payout sent', properties: { payout: payoutView(result, true) } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}

export const refreshOnePayout = async (req, res) => {
    try {
        const p = await Payout.findById(req.params.id)
        if (!p) return res.status(404).json({ message: 'Payout not found' })
        return res.status(200).json({ properties: { payout: payoutView(await refreshPayout(p), true) } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}
