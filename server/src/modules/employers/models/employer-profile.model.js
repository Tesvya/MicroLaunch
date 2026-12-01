import mongoose from 'mongoose'
const fileSchema = new mongoose.Schema({
    fileId: { type: mongoose.Schema.Types.ObjectId, ref: 'EmployerFile', required: true },
    originalName: { type: String, required: true }, mimeType: { type: String, required: true }, size: { type: Number, required: true }
}, { _id: false })
// One record per employer account. Until an admin approves it the employer cannot post listings.
const s = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    businessName: { type: String, required: true, trim: true },
    businessType: { type: String, default: '', trim: true },
    contactNumber: { type: String, default: '', trim: true },
    address: { type: String, default: '', trim: true },
    description: { type: String, default: '' },
    verificationStatus: { type: String, enum: ['PENDING', 'APPROVED', 'REJECTED'], default: 'PENDING' },
    files: { type: [fileSchema], default: [] },
    rejectionReason: { type: String, default: '' },
    submittedAt: { type: Date, default: Date.now },
    decidedAt: { type: Date, default: null },
    decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
})
export default mongoose.model('EmployerProfile', s)
