import mongoose from 'mongoose'
const fileSchema = new mongoose.Schema({
    fileId: { type: mongoose.Schema.Types.ObjectId, ref: 'PwdFile', required: true },
    originalName: { type: String, required: true }, mimeType: { type: String, required: true }, size: { type: Number, required: true }
}, { _id: false })
// One record per user. A rejected user resubmits into the same record.
const s = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    status: { type: String, enum: ['PENDING', 'APPROVED', 'REJECTED'], default: 'PENDING' },
    // Declared with the PWD ID and kept only while it is approved (see shared/accessibility.js). Visible to the person, admins and employers they apply to.
    disabilityTypes: { type: [String], default: [] },
    // Where the types came from: the person ticked them, the ID scan read them, or an administrator corrected them.
    typeSource: { type: String, enum: ['', 'USER', 'ID_SCAN', 'ADMIN'], default: '' },
    documentType: { type: String, enum: ['PWD_ID', 'SENIOR_ID', 'SCHOOL_ID', 'OTHER'], default: 'OTHER' },
    // What the automatic check found. autoVerified = approved by the system without an admin.
    autoVerified: { type: Boolean, default: false },
    ocr: { type: new mongoose.Schema({ ran: Boolean, confidence: Number, typeMatched: Boolean, nameMatched: Boolean, matchedTerms: [String], textSample: String, note: String, detectedTypes: [String], physicalDetected: Boolean }, { _id: false }), default: undefined },
    files: { type: [fileSchema], default: [] },
    rejectionReason: { type: String, default: '' },
    submittedAt: { type: Date, default: Date.now },
    decidedAt: { type: Date, default: null },
    decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
})
export default mongoose.model('PwdVerification', s)
