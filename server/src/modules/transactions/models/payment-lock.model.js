import mongoose from 'mongoose'
// One document per piece of work that is being paid or has been paid. The unique index on applicationId is what makes
// "pay exactly once" true even when two requests arrive at the same moment: the database itself refuses the second one.
// It is removed only when a payment attempt fails before any money moved.
const s = new mongoose.Schema({ applicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', required: true, unique: true }, createdAt: { type: Date, default: Date.now } })
export default mongoose.model('PaymentLock', s)
