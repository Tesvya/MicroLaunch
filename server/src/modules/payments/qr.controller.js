import Transaction from '../transactions/models/transaction.model.js'
import PaymentQr from './models/payment-qr.model.js'
import { detectFileType } from '../applications/fileTypes.js'
import { logActivity } from '../activitylogs/activitylogs.controller.js'
import { markSuccess, peso } from './payments.controller.js'

// Worker-uploaded payment QR. The worker uploads their own "receive money" QR once. When work is verified, the employer
// opens that QR, scans it with their own wallet app, sends the money there, then confirms here. Confirming records the
// earnings automatically. The platform does not move or hold money.

export const QR_METHOD = { GCASH: 'QR_GCASH', MAYA: 'QR_MAYA', PAYPAL: 'QR_PAYPAL', OTHER: 'QR_OTHER' }
export const QR_LABEL = { GCASH: 'GCash', MAYA: 'Maya', PAYPAL: 'PayPal', OTHER: 'Other wallet or bank' }
const MAX_QR_BYTES = 2 * 1024 * 1024
const meta = (q) => (q ? { provider: q.provider, providerLabel: QR_LABEL[q.provider], accountName: q.accountName, updatedAt: q.updatedAt, size: q.size } : null)
const sendImage = (res, q) => { res.set({ 'Content-Type': q.mimeType, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Disposition': 'inline' }); return res.status(200).send(q.data) }

export const getMyQr = async (req, res) => {
    try { return res.status(200).json({ properties: { paymentQr: meta(await PaymentQr.findOne({ userId: req.user._id }).select('-data').lean()) } }) }
    catch (error) { return res.status(500).json({ message: error.message }) }
}

export const saveMyQr = async (req, res) => {
    try {
        const provider = String(req.body.provider || '').toUpperCase()
        if (!QR_METHOD[provider]) return res.status(400).json({ message: 'Choose GCash, Maya, PayPal or Other' })
        const accountName = String(req.body.accountName || '').trim().slice(0, 80)
        const file = req.files?.[0]
        const existing = await PaymentQr.findOne({ userId: req.user._id })
        if (!file && !existing) return res.status(400).json({ message: 'Attach the QR code image.' })
        const update = { provider, accountName, updatedAt: new Date() }
        if (file) {
            if (file.size > MAX_QR_BYTES) return res.status(413).json({ message: 'The QR image must be 2 MB or smaller.' })
            const type = detectFileType(file.buffer, file.originalname, 'QR')
            if (!type) return res.status(400).json({ message: 'Upload the QR as a PNG, JPG or WebP image.' })
            Object.assign(update, { mimeType: type.mimeType, data: file.buffer, size: file.size })
        }
        const q = await PaymentQr.findOneAndUpdate({ userId: req.user._id }, { $set: update }, { upsert: true, new: true, setDefaultsOnInsert: true })
        return res.status(200).json({ message: 'Payment QR saved', properties: { paymentQr: meta(q) } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}

export const deleteMyQr = async (req, res) => {
    try {
        if (await Transaction.exists({ userId: req.user._id, provider: 'WORKER_QR', status: 'PENDING' })) return res.status(409).json({ message: 'A payment to you is waiting. Wait until it is paid or cancelled before removing your QR.' })
        await PaymentQr.deleteOne({ userId: req.user._id })
        return res.status(200).json({ message: 'Payment QR removed' })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}

export const getMyQrImage = async (req, res) => {
    try {
        const q = await PaymentQr.findOne({ userId: req.user._id })
        if (!q) return res.status(404).json({ message: 'No payment QR uploaded yet' })
        return sendImage(res, q)
    } catch (error) { return res.status(500).json({ message: error.message }) }
}

/** The worker's QR for one payment: the employer who owes it, the worker, or an admin. Only while the payment is waiting (admins any time). */
export const getPaymentQrImage = async (req, res) => {
    try {
        const role = req.user.roleId?.name
        const own = role === 'ADMIN' ? {} : role === 'EMPLOYER' ? { employerId: req.user._id } : { userId: req.user._id }
        const t = await Transaction.findOne({ _id: req.params.id, provider: 'WORKER_QR', ...own })
        if (!t || (role !== 'ADMIN' && t.status !== 'PENDING')) return res.status(404).json({ message: 'Payment not found' })
        const q = await PaymentQr.findOne({ userId: t.userId })
        if (!q) return res.status(404).json({ message: 'The worker has no QR on file' })
        return sendImage(res, q)
    } catch (error) { return res.status(500).json({ message: error.message }) }
}

/** The worker's QR details for an employer's payment screen (no image, just who and which wallet). */
export const qrSummaryFor = async (userIds) => {
    const rows = await PaymentQr.find({ userId: { $in: userIds } }).select('userId provider accountName').lean()
    return new Map(rows.map((r) => [String(r.userId), { provider: r.provider, providerLabel: QR_LABEL[r.provider], accountName: r.accountName }]))
}

/** EMPLOYER: "I sent the money." Marks the payment paid exactly once and records the worker's earnings. */
export const confirmQrPayment = async (req, res) => {
    try {
        const t0 = await Transaction.findOne({ _id: req.params.id, employerId: req.user._id, provider: 'WORKER_QR' })
        if (!t0) return res.status(404).json({ message: 'Payment not found' })
        if (t0.status === 'SUCCESS') return res.status(200).json({ message: 'Already confirmed', properties: { transaction: t0 } })
        if (t0.status !== 'PENDING') return res.status(409).json({ message: 'This payment was cancelled.' })
        const paymentReference = String(req.body?.paymentReference || '').trim().slice(0, 60)
        const t = await Transaction.findOneAndUpdate({ _id: t0._id, status: 'PENDING' }, { $set: { status: 'SUCCESS', completedAt: new Date() } }, { new: true })
        if (!t) return res.status(200).json({ message: 'Already confirmed', properties: { transaction: await Transaction.findById(t0._id) } })
        await markSuccess(t, { note: 'Employer confirmed the payment was sent to the worker\'s own QR code.', paymentReference, confirmedAt: new Date().toISOString() })
        await logActivity({ adminId: req.user._id, activity: `Employer confirmed QR payment ${t.referenceNumber} (${peso(t.amount)})${paymentReference ? ` ref ${paymentReference}` : ''}`, module: 'TRANSACTIONS' }).catch(() => {})
        return res.status(200).json({ message: 'Payment confirmed', properties: { transaction: t } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}

