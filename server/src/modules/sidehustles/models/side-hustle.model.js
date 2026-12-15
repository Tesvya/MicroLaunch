import mongoose from 'mongoose'
const sideHustleSchema = new mongoose.Schema({
    title: { type: String, required: true, trim: true }, description: { type: String, required: true },
    requiredSkills: { type: [String], default: [] }, category: { type: [String], default: [] }, workDemands: { type: [String], default: [] }, subcategory: { type: String, default: '', trim: true, lowercase: true },
    experienceLevelRequired: { type: String, enum: ['NONE','BEGINNER','INTERMEDIATE','EXPERIENCED'], default: 'NONE' },
    estimatedWeeklyHours: { type: Number, default: 0, min: 0 }, // always per week; derived from hoursValue when the employer enters hours per day
    hoursUnit: { type: String, enum: ['WEEK', 'DAY'], default: 'WEEK' },
    hoursValue: { type: Number, default: 0, min: 0, max: 168 },
    subcategoryOther: { type: String, default: '', trim: true, maxlength: 60 },
    workMode: { type: String, enum: ['REMOTE','ONSITE','HYBRID'], default: 'REMOTE' },
    requiredDays: { type: [String], enum: ['MON','TUE','WED','THU','FRI','SAT','SUN'], default: [] },
    location: { type: String, default: '' }, payType: { type: String, enum: ['HOURLY','PER_TASK','FIXED','COMMISSION'], default: 'PER_TASK' },
    payAmountMin: { type: Number, default: 0, min: 0 }, payAmountMax: { type: Number, default: 0, min: 0 },
    // How many applicants the employer wants to accept. null = not specified (no cap), e.g. listings created before this field existed.
    openings: { type: Number, min: 1, default: null },
    status: { type: String, enum: ['ACTIVE','CLOSED','DRAFT','SUSPENDED'], default: 'ACTIVE' },
    // The verified employer who owns the listing. Only the owner may edit it or review its applicants.
    employerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    // Set when an admin suspends the listing during moderation; the employer sees the reason.
    moderation: { type: new mongoose.Schema({ reason: String, by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, at: Date }, { _id: false }), default: undefined },
    suitableFor: { type: [String], enum: ['STUDENT','FREELANCER','UNEMPLOYED','PART_TIME_WORKER','SENIOR_CITIZEN','PWD','OTHER'], default: [] },
    approvalLock: { type: new mongoose.Schema({ token: String, until: Date }, { _id: false }), default: undefined, select: false }, // see applications/listingLock.js
    postedByAdminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }, // legacy: listings made by an admin before employers existed
    createdAt: { type: Date, default: Date.now }, updatedAt: { type: Date, default: null }
})
sideHustleSchema.index({ requiredSkills: 1 }); sideHustleSchema.index({ category: 1 }); sideHustleSchema.index({ subcategory: 1 }); sideHustleSchema.index({ status: 1 })
export default mongoose.model('SideHustle', sideHustleSchema)
