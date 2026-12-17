import mongoose from 'mongoose'
// One payout per confirmed employer payment (the unique transactionId makes a repeated webhook or status check harmless).
// WAITING = the worker has no payout account yet, PENDING = ready to send / retry, PROCESSING = handed to the provider,
// SENT = the provider confirmed it, FAILED = could not be sent (an admin can retry).
const s = new mongoose.Schema({
    transactionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Transaction', required: true, unique: true },
    applicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', default: null },
    round: { type: Number, default: 1 },
    workerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    employerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    referenceNumber: { type: String, required: true },
    amount: { type: Number, required: true },
    currency: { type: String, default: 'PHP' },
    provider: { type: String, enum: ['', 'PAYPAL', 'GCASH', 'MAYA'], default: '' },
    accountName: { type: String, default: '' },
    destination: { type: String, default: '' },
    status: { type: String, enum: ['WAITING', 'PENDING', 'PROCESSING', 'SENT', 'FAILED'], default: 'PENDING', index: true },
    mode: { type: String, enum: ['', 'LIVE', 'SIMULATED'], default: '' },
    gatewayReferenceId: { type: String, default: '' },
    failureReason: { type: String, default: '' },
    attempts: { type: Number, default: 0 },
    sentAt: { type: Date, default: null },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
})
export default mongoose.model('Payout', s)
