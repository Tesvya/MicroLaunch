import mongoose from 'mongoose'
// A job seeker or an employer reports a problem (unpaid work, fake listing, unfair rejection...). Admins resolve it.
const s = new mongoose.Schema({
    raisedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    raisedByRole: { type: String, enum: ['USER', 'EMPLOYER'], required: true },
    applicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', default: null },
    sideHustleId: { type: mongoose.Schema.Types.ObjectId, ref: 'SideHustle', default: null },
    againstUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    category: { type: String, enum: ['FAKE_LISTING', 'PAYMENT', 'WORK_QUALITY', 'CONDUCT', 'OTHER'], default: 'OTHER' },
    message: { type: String, required: true, maxlength: 1000 },
    status: { type: String, enum: ['OPEN', 'RESOLVED', 'DISMISSED'], default: 'OPEN' },
    resolution: { type: String, default: '' },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    resolvedAt: { type: Date, default: null },
    createdAt: { type: Date, default: Date.now }
})
s.index({ status: 1, createdAt: -1 })
export default mongoose.model('Dispute', s)
