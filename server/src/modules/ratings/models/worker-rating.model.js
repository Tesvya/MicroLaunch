import mongoose from 'mongoose'
// An employer's rating of a worker, given once per completed piece of work.
// Only the employer who ran the job can write it; the worker and other employers reviewing that worker can read it.
const s = new mongoose.Schema({
    applicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', required: true, unique: true }, // one rating per piece of work
    employerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    workerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    sideHustleId: { type: mongoose.Schema.Types.ObjectId, ref: 'SideHustle', default: null },
    stars: { type: Number, required: true, min: 1, max: 5 },
    wouldHireAgain: { type: Boolean, default: null }, // the quick "reliability" signal other employers look at
    comment: { type: String, default: '', maxlength: 500 },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: null }
})
s.index({ employerId: 1 })
export default mongoose.model('WorkerRating', s)
