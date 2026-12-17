import mongoose from 'mongoose'
// Where MICROLAUNCH sends a worker's money once an employer's payment is confirmed. One per worker.
// destination: the PayPal email, or the GCash / Maya mobile number.
const s = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    provider: { type: String, enum: ['PAYPAL', 'GCASH', 'MAYA'], required: true },
    accountName: { type: String, required: true, trim: true, maxlength: 80 },
    destination: { type: String, required: true, trim: true, maxlength: 120 },
    updatedAt: { type: Date, default: Date.now }
})
export default mongoose.model('PayoutAccount', s)
