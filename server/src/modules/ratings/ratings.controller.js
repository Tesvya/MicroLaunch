import mongoose from 'mongoose'
import WorkerRating from './models/worker-rating.model.js'
import Application from '../applications/models/application.model.js'
import SideHustle from '../sidehustles/models/side-hustle.model.js'
import EmployerProfile from '../employers/models/employer-profile.model.js'
import User from '../auth/models/user.model.js'
import { createNotification } from '../notifications/notifications.controller.js'
import { logActivity } from '../activitylogs/activitylogs.controller.js'

const round1 = (n) => Math.round(n * 10) / 10

/** Average, count and the share of employers who would hire again. Done in code so it works on any database. */
export const summarize = (ratings) => {
    const count = ratings.length
    if (!count) return { average: 0, count: 0, wouldHireAgainPercent: null, wouldHireAgainCount: 0 }
    const answered = ratings.filter((r) => typeof r.wouldHireAgain === 'boolean')
    const yes = answered.filter((r) => r.wouldHireAgain).length
    return { average: round1(ratings.reduce((sum, r) => sum + r.stars, 0) / count), count, wouldHireAgainPercent: answered.length ? Math.round((yes / answered.length) * 100) : null, wouldHireAgainCount: yes }
}

/** Turns stored ratings into what a reader may see: the stars and words, which business gave them and for which job. No employer account details. */
const toReviews = async (ratings) => {
    const employerIds = [...new Set(ratings.map((r) => String(r.employerId)))]
    const listingIds = [...new Set(ratings.map((r) => String(r.sideHustleId)).filter((x) => x && x !== 'null'))]
    const [profiles, users, listings] = await Promise.all([
        EmployerProfile.find({ userId: { $in: employerIds } }).select('userId businessName').lean(),
        User.find({ _id: { $in: employerIds } }).select('name').lean(),
        SideHustle.find({ _id: { $in: listingIds } }).select('title').lean()
    ])
    const business = new Map(users.map((u) => [String(u._id), u.name])); for (const p of profiles) business.set(String(p.userId), p.businessName)
    const title = new Map(listings.map((l) => [String(l._id), l.title]))
    return ratings.map((r) => ({ _id: r._id, stars: r.stars, wouldHireAgain: r.wouldHireAgain, comment: r.comment, createdAt: r.createdAt, business: business.get(String(r.employerId)) || 'An employer', listingTitle: title.get(String(r.sideHustleId)) || '' }))
}

/** Ratings for several workers at once (used on the employer's applicant list): { summary, reviews } per worker id. */
export const getWorkerRatingMap = async (workerIds, { reviewLimit = 5 } = {}) => {
    const out = new Map()
    if (!workerIds.length) return out
    const all = await WorkerRating.find({ workerId: { $in: workerIds } }).sort({ createdAt: -1 }).lean()
    const byWorker = new Map()
    for (const r of all) { const k = String(r.workerId); if (!byWorker.has(k)) byWorker.set(k, []); byWorker.get(k).push(r) }
    const shown = [...byWorker.values()].flatMap((list) => list.slice(0, reviewLimit))
    const reviews = new Map((await toReviews(shown)).map((v) => [String(v._id), v]))
    for (const [k, list] of byWorker) out.set(k, { summary: summarize(list), reviews: list.slice(0, reviewLimit).map((r) => reviews.get(String(r._id))) })
    return out
}
/** The ratings this employer has already given, by application id. */
export const getGivenRatings = async (employerId, applicationIds) => {
    if (!employerId || !applicationIds.length) return new Map()
    const mine = await WorkerRating.find({ employerId, applicationId: { $in: applicationIds } }).select('applicationId stars wouldHireAgain comment updatedAt createdAt').lean()
    return new Map(mine.map((r) => [String(r.applicationId), r]))
}

/** EMPLOYER: rate the worker on a piece of work you verified as completed. Sending it again edits your rating. */
export const rateWorker = async (req, res) => {
    try {
        const { applicationId } = req.body
        const stars = Number(req.body.stars)
        if (!Number.isInteger(stars) || stars < 1 || stars > 5) return res.status(400).json({ message: 'Choose a star rating from 1 to 5.' })
        const comment = String(req.body.comment ?? '').trim()
        if (comment.length > 500) return res.status(400).json({ message: 'Keep the comment to 500 characters or fewer.' })
        const hire = req.body.wouldHireAgain
        if (hire !== undefined && hire !== null && typeof hire !== 'boolean') return res.status(400).json({ message: 'Would you hire this person again must be yes or no.' })
        if (!mongoose.isValidObjectId(applicationId)) return res.status(404).json({ message: 'Application not found' })
        const app = await Application.findById(String(applicationId)).populate('sideHustleId', 'title employerId')
        // 404 for somebody else's job so employers cannot probe each other
        if (!app || !app.sideHustleId || String(app.sideHustleId.employerId) !== String(req.user._id)) return res.status(404).json({ message: 'Application not found' })
        if (app.applicationStatus !== 'COMPLETED') return res.status(409).json({ message: 'You can rate a worker once you have verified their finished work.' })

        const fields = { stars, comment, wouldHireAgain: typeof hire === 'boolean' ? hire : null }
        const existing = await WorkerRating.findOne({ applicationId: app._id }).select('_id')
        let rating, created = false
        if (existing) { await WorkerRating.updateOne({ _id: existing._id }, { $set: { ...fields, updatedAt: new Date() } }); rating = await WorkerRating.findById(existing._id) }
        else {
            try { rating = await WorkerRating.create({ ...fields, applicationId: app._id, employerId: req.user._id, workerId: app.userId, sideHustleId: app.sideHustleId._id }); created = true }
            catch (error) {
                if (error.code !== 11000) throw error // two simultaneous first ratings: keep one, treat the second as an edit
                await WorkerRating.updateOne({ applicationId: app._id }, { $set: { ...fields, updatedAt: new Date() } }); rating = await WorkerRating.findOne({ applicationId: app._id })
            }
        }
        if (created) {
            await createNotification({ userId: app.userId, notificationType: 'APPLICATION', title: 'You received a rating', message: `An employer rated your work on "${app.sideHustleId.title}": ${stars} out of 5.`, link: '/app/profile' })
            await logActivity({ adminId: req.user._id, activity: `Employer rated a worker ${stars}/5 for "${app.sideHustleId.title}"`, module: 'FEEDBACK' })
        }
        return res.status(created ? 201 : 200).json({ message: created ? 'Rating saved' : 'Rating updated', properties: { rating } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}

/** USER: the ratings employers have given me. */
export const listMyRatings = async (req, res) => {
    try {
        const ratings = await WorkerRating.find({ workerId: req.user._id }).sort({ createdAt: -1 }).lean()
        return res.status(200).json({ properties: { summary: summarize(ratings), ratings: await toReviews(ratings.slice(0, 50)) } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}

/** EMPLOYER (only for people who applied to their listings) and ADMIN: a worker's ratings. */
export const getWorkerRatings = async (req, res) => {
    try {
        const workerId = req.params.userId
        if (req.user.roleId?.name === 'EMPLOYER') {
            const mine = await SideHustle.find({ employerId: req.user._id }).select('_id').lean()
            if (!(await Application.exists({ userId: workerId, sideHustleId: { $in: mine.map((l) => l._id) } }))) return res.status(404).json({ message: 'Worker not found' })
        }
        const ratings = await WorkerRating.find({ workerId }).sort({ createdAt: -1 }).lean()
        return res.status(200).json({ properties: { summary: summarize(ratings), ratings: await toReviews(ratings.slice(0, 50)) } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}
