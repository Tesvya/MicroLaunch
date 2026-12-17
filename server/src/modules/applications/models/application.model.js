import mongoose from 'mongoose'
const attachmentSchema = new mongoose.Schema({
    fileId: { type: mongoose.Schema.Types.ObjectId, ref: 'ApplicationFile', required: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true }
}, { _id: false })
const submissionSchema = new mongoose.Schema({
    note: { type: String, default: '' },
    attachments: { type: [attachmentSchema], default: [] },
    submittedAt: { type: Date, default: null }
}, { _id: false })
const s = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    sideHustleId: { type: mongoose.Schema.Types.ObjectId, ref: 'SideHustle', required: true },
    recommendationId: { type: mongoose.Schema.Types.ObjectId, ref: 'RecommendationLog', default: null },
    coverNote: { type: String, default: '' },
    attachments: { type: [attachmentSchema], default: [] },
    applicationStatus: { type: String, enum: ['PENDING', 'APPROVED', 'SUBMITTED', 'REJECTED', 'COMPLETED', 'CANCELLED'], default: 'PENDING' },
    // Employer's message to the applicant: the REASON when rejected, and the next steps when approved (both required).
    decisionMessage: { type: String, default: '' },
    decidedAt: { type: Date, default: null },
    decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    // Proof of completed work (APPROVED -> SUBMITTED) and the employer's verdict on it (SUBMITTED -> COMPLETED, or back to APPROVED with changes requested).
    submission: { type: submissionSchema, default: undefined },
    reviewNote: { type: String, default: '' },
    // Work can be paid in rounds: after a round is paid the employer may start the next one. Earlier rounds are kept here as a record.
    round: { type: Number, default: 1, min: 1 },
    pastRounds: { type: [new mongoose.Schema({ round: Number, submission: { type: submissionSchema, default: undefined }, reviewNote: { type: String, default: '' }, amount: { type: Number, default: 0 }, referenceNumber: { type: String, default: '' }, paidAt: { type: Date, default: null } }, { _id: false })], default: [] },
    applicationDate: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: null }
})
s.index({ userId: 1, sideHustleId: 1 }, { unique: true })
export default mongoose.model('Application', s)
