import mongoose from 'mongoose'
// The QR code a worker uploads so employers can pay them (a GCash, Maya or PayPal "receive money" QR). One per worker.
// The image is only ever served to the worker, to an employer who has a payment with that worker, and to admins.
const s = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    provider: { type: String, enum: ['GCASH', 'MAYA', 'PAYPAL', 'OTHER'], required: true },
    accountName: { type: String, default: '', trim: true, maxlength: 80 },
    mimeType: { type: String, required: true },
    data: { type: Buffer, required: true },
    size: { type: Number, default: 0 },
    updatedAt: { type: Date, default: Date.now }
})
export default mongoose.model('PaymentQr', s)
