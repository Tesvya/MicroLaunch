import mongoose from 'mongoose'
import { qrSummaryFor } from '../payments/qr.controller.js'
import Application from './models/application.model.js'
import ApplicationFile from './models/application-file.model.js'
import SideHustle from '../sidehustles/models/side-hustle.model.js'
import UserProfile from '../profile/models/user-profile.model.js'
import PwdVerification from '../profile/models/pwd-verification.model.js'
import Transaction from '../transactions/models/transaction.model.js'
import { createNotification } from '../notifications/notifications.controller.js'
import { logActivity } from '../activitylogs/activitylogs.controller.js'
import { sendMail, decisionEmail } from '../../shared/utils/mailer.js'
import { publicClientUrl } from '../../shared/utils/urls.js'
import { detectFileType, unsupportedMessage, cleanFileName } from './fileTypes.js'
import { withListingLock } from './listingLock.js'
import { filledCountMap } from './filledCounts.js'
import { summarizePayments, withPayouts } from './rounds.js'
import { accountSummaryFor } from '../payments/payoutAccount.controller.js'
import PaymentLock from '../transactions/models/payment-lock.model.js'
import { getWorkerRatingMap, getGivenRatings } from '../ratings/ratings.controller.js'


// RFC 6266/5987: ASCII fallback for old clients + the real UTF-8 name in filename*. (Raw accents in a quoted filename are not portable.)
export const attachmentHeader = (name) => {
    const ascii = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_')
    const encoded = encodeURIComponent(name).replace(/['()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase())
    return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`
}

// ── USER ──────────────────────────────────────────────────────────────────────

export const applyToSideHustle = async (req, res) => {
    try {
        const { sideHustleId, recommendationId, coverNote } = req.validatedData.body
        if (!mongoose.isValidObjectId(sideHustleId)) return res.status(404).json({ message: 'Side-hustle listing not found or no longer active' })

        // Check every file by its real contents before anything is stored
        const checked = []
        for (const f of req.files || []) {
            const name = cleanFileName(f.originalname)
            const type = detectFileType(f.buffer, name, 'WORK')
            if (!type) return res.status(400).json({ message: unsupportedMessage(name, 'WORK') })
            checked.push({ name, mimeType: type.mimeType, size: f.size, buffer: f.buffer })
        }

        // Job seekers must be verified (ID checked automatically or by an admin) before they can apply
        const verification = await PwdVerification.findOne({ userId: req.user._id }).select('status')
        if (verification?.status !== 'APPROVED') return res.status(403).json({ code: 'VERIFICATION_REQUIRED', message: verification?.status === 'PENDING' ? 'Your ID is still being verified. You can apply as soon as it is approved.' : 'Verify your account first: upload a valid ID (PWD, Senior Citizen, School or other supporting document) under My Profile.' })

        const listing = await SideHustle.findById(sideHustleId)
        if (!listing || listing.status !== 'ACTIVE') return res.status(404).json({ message: 'Side-hustle listing not found or no longer active' })


        const fields = { coverNote: coverNote || '', recommendationId: mongoose.isValidObjectId(recommendationId) ? recommendationId : null }
        let application = await Application.findOne({ userId: req.user._id, sideHustleId })
        if (application && !['CANCELLED', 'REJECTED'].includes(application.applicationStatus)) return res.status(409).json({ message: 'You have already applied to this opportunity' })

        if (application) {
            // Re-applying after cancelling or being rejected: reuse the record, drop the old files
            await ApplicationFile.deleteMany({ applicationId: application._id })
            application.set({ ...fields, applicationStatus: 'PENDING', attachments: [], decisionMessage: '', decidedAt: null, decidedBy: null, applicationDate: new Date(), updatedAt: new Date() })
            await application.save()
        } else {
            application = await Application.create({ userId: req.user._id, sideHustleId, ...fields })
        }

        if (checked.length) {
            const docs = await ApplicationFile.insertMany(checked.map((c) => ({ userId: req.user._id, applicationId: application._id, originalName: c.name, mimeType: c.mimeType, size: c.size, data: c.buffer })))
            application.attachments = docs.map((d) => ({ fileId: d._id, originalName: d.originalName, mimeType: d.mimeType, size: d.size }))
            await application.save()
        }

        if (listing.employerId) await createNotification({ userId: listing.employerId, notificationType: 'APPLICATION', title: 'New applicant', message: `${req.user.name} applied to "${listing.title}".`, link: '/employer/applicants' })
        await createNotification({ userId: req.user._id, notificationType: 'APPLICATION', title: 'Application submitted', message: `You successfully applied to "${listing.title}". Your application is pending review.` })
        return res.status(201).json({ message: 'Application submitted successfully', properties: { application } })
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ message: 'You have already applied to this opportunity' })
        return res.status(500).json({ message: error.message })
    }
}

export const listMyApplications = async (req, res) => {
    try {
        const apps = await Application.find({ userId: req.user._id }).populate({ path: 'sideHustleId', select: 'title workMode payAmountMin payAmountMax payType location status employerId', populate: { path: 'employerId', select: 'name' } }).sort({ applicationDate: -1 }).lean()
        const txs = await Transaction.find({ applicationId: { $in: apps.map((a) => a._id) } }).select('applicationId round status amount referenceNumber method provider requestedBy checkoutUrl simulatedGatewayResponse').sort({ createdAt: 1 }).lean()
        // The worker may see the QR link only for a payment request they made themselves, while it is waiting
        for (const t of txs) { if (!(t.requestedBy === 'WORKER' && t.status === 'PENDING')) delete t.checkoutUrl; t.expiresAt = t.simulatedGatewayResponse?.expiresAt || null; delete t.simulatedGatewayResponse }
        const sums = await withPayouts(summarizePayments(apps, txs))
        const applications = apps.map((a) => { const s = sums.get(String(a._id)); return { ...a, round: s.round, payment: s.payment, paidRounds: s.paidRounds, totalPaid: s.totalPaid } })
        return res.status(200).json({ properties: { applications } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}

export const cancelApplication = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Application not found' })
        const app = await Application.findOne({ _id: req.params.id, userId: req.user._id })
        if (!app) return res.status(404).json({ message: 'Application not found' })
        if (app.applicationStatus !== 'PENDING') return res.status(400).json({ message: 'Only pending applications can be cancelled' })
        app.applicationStatus = 'CANCELLED'; app.updatedAt = new Date(); await app.save()
        return res.status(200).json({ message: 'Application cancelled', properties: { application: app } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}

/** Downloads one attached file. Only the applicant who uploaded it and admins may fetch it. */
export const downloadAttachment = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.fileId)) return res.status(404).json({ message: 'File not found' })
        const file = await ApplicationFile.findById(req.params.fileId)
        const role = req.user.roleId?.name
        let allowed = Boolean(file) && (role === 'ADMIN' || String(file.userId) === String(req.user._id))
        if (file && !allowed && role === 'EMPLOYER') { // the employer who owns the listing the file was sent to
            const app = await Application.findById(file.applicationId).select('sideHustleId').populate('sideHustleId', 'employerId')
            allowed = String(app?.sideHustleId?.employerId) === String(req.user._id)
        }
        // 404 (not 403) for other people's files so their existence is not revealed
        if (!allowed) return res.status(404).json({ message: 'File not found' })
        res.setHeader('Content-Disposition', attachmentHeader(file.originalName)) // always a download, never rendered inline by the browser
        res.setHeader('Content-Type', file.mimeType)    // the type we VERIFIED from the file's contents
        res.setHeader('Cache-Control', 'private, no-store')
        return res.send(file.data)
    } catch (error) { return res.status(500).json({ message: error.message }) }
}

// ── EMPLOYER + ADMIN READ-ONLY VIEW ───────────────────────────────────────────

const decorate = async (apps, employerViewer = null) => {
    // Give the reviewer what they need to decide: applicant profile + ID verification + how many openings are already filled
    const userIds = [...new Set(apps.map((a) => a.userId?._id).filter(Boolean).map(String))].map((i) => new mongoose.Types.ObjectId(i))
    const [profiles, verifications] = userIds.length ? await Promise.all([
        UserProfile.find({ userId: { $in: userIds } }).select('userId bio skills interests qualifications experienceLevel weeklyAvailabilityHours hoursUnit hoursValue availableDays userGroup location').lean(),
        PwdVerification.find({ userId: { $in: userIds } }).select('userId status documentType autoVerified disabilityTypes').lean()
    ]) : [[], []]
    const profileByUser = new Map(profiles.map((p) => [String(p.userId), p]))
    const verifiedByUser = new Map(verifications.map((v) => [String(v.userId), v]))
    const filled = await filledCountMap(apps.map((a) => a.sideHustleId?._id).filter(Boolean))
    const txs = await Transaction.find({ applicationId: { $in: apps.map((a) => a._id) } }).select('applicationId round status amount referenceNumber').sort({ createdAt: 1 }).lean()
    const sums = await withPayouts(summarizePayments(apps, txs))
    const payoutAccountOf = await accountSummaryFor(userIds)
    const ratingsOf = await getWorkerRatingMap(userIds.map(String))
    const qrOf = await qrSummaryFor(userIds)
    const givenByMe = await getGivenRatings(employerViewer, apps.filter((x) => x.applicationStatus === 'COMPLETED').map((x) => x._id))
    return apps.map((a) => ({ ...a, workerQr: a.userId ? qrOf.get(String(a.userId._id)) || null : null, workerPayoutAccount: a.userId ? payoutAccountOf.get(String(a.userId._id)) || null : null, workerRatings: a.userId ? ratingsOf.get(String(a.userId._id)) || { summary: { average: 0, count: 0, wouldHireAgainPercent: null, wouldHireAgainCount: 0 }, reviews: [] } : null, myRating: givenByMe.get(String(a._id)) || null, applicantProfile: a.userId ? profileByUser.get(String(a.userId._id)) || null : null, applicantVerification: a.userId ? (() => { const v = verifiedByUser.get(String(a.userId._id)); if (!v) return null; return v.status === 'APPROVED' && v.documentType === 'PWD_ID' ? v : { ...v, disabilityTypes: [] } })() : null, approvedCount: a.sideHustleId ? filled.get(String(a.sideHustleId._id)) || 0 : 0, ...(() => { const s = sums.get(String(a._id)); return { round: s.round, payment: s.payment, paidRounds: s.paidRounds, totalPaid: s.totalPaid } })() }))
}
const LISTING_FIELDS = 'title workMode payAmountMin payAmountMax payType openings status employerId'

/** EMPLOYER: applications to the employer's own listings only. */
export const listEmployerApplications = async (req, res) => {
    try {
        const mine = await SideHustle.find({ employerId: req.user._id }).select('_id').lean()
        const { status } = req.query
        const apps = await Application.find({ sideHustleId: { $in: mine.map((l) => l._id) }, ...(status ? { applicationStatus: status } : {}) })
            .populate('userId', 'name email').populate('sideHustleId', LISTING_FIELDS).sort({ applicationDate: -1 }).lean()
        return res.status(200).json({ properties: { applications: await decorate(apps, req.user._id) } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}

/** ADMIN: read-only monitoring of every application. Admins do not approve or reject applicants. */
export const listAllApplications = async (req, res) => {
    try {
        const { status } = req.query
        const apps = await Application.find(status ? { applicationStatus: status } : {})
            .populate('userId', 'name email').populate({ path: 'sideHustleId', select: LISTING_FIELDS, populate: { path: 'employerId', select: 'name email' } }).sort({ applicationDate: -1 }).lean()
        return res.status(200).json({ properties: { applications: await decorate(apps) } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}

// Allowed moves for the employer. Work is verified separately (reviewWork); payment follows verification.
const ALLOWED = { PENDING: ['APPROVED', 'REJECTED'], APPROVED: ['REJECTED'] }

export const updateApplicationStatus = async (req, res) => {
    try {
        const { applicationStatus, decisionMessage } = req.validatedData.body
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Application not found' })
        const app = await Application.findById(req.params.id).populate('userId', 'name email').populate('sideHustleId', 'title openings status employerId')
        // 404 for applications to somebody else's listing, so employers cannot probe each other
        if (!app || !app.sideHustleId || String(app.sideHustleId.employerId) !== String(req.user._id)) return res.status(404).json({ message: 'Application not found' })
        if (!app.userId) return res.status(409).json({ message: 'The applicant no longer exists' })
        if (!ALLOWED[app.applicationStatus]?.includes(applicationStatus)) return res.status(409).json({ message: `An application that is ${app.applicationStatus.toLowerCase()} cannot be changed to ${applicationStatus.toLowerCase()}.` })

        const listing = app.sideHustleId
        const previousStatus = app.applicationStatus
        let fillsLastOpening = false
        // Returns an error message, or '' once saved
        const applyDecision = async () => {
            if (applicationStatus === 'APPROVED' && listing.openings != null) {
                const taken = await Application.countDocuments({ sideHustleId: listing._id, applicationStatus: { $in: ['APPROVED', 'SUBMITTED', 'COMPLETED'] } })
                if (taken >= listing.openings) return `All ${listing.openings} opening(s) for this side-hustle are already filled. Increase the number of openings on the listing first.`
                fillsLastOpening = taken + 1 >= listing.openings
            }
            const message = (decisionMessage || '').trim()
            const now = new Date()
            // Only if nobody (another tab, or the applicant cancelling) changed it in the meantime
            const saved = await Application.updateOne({ _id: app._id, applicationStatus: previousStatus }, { $set: { applicationStatus, decisionMessage: message, decidedAt: now, decidedBy: req.user._id, updatedAt: now } })
            app.applicationStatus = applicationStatus; app.decisionMessage = message
            return saved.modifiedCount ? '' : 'This application was just changed by someone else. Refresh and try again.'
        }
        const problem = applicationStatus === 'APPROVED' ? await withListingLock(listing._id, applyDecision) : await applyDecision()
        if (problem === null) return res.status(409).json({ message: 'Another approval for this listing is in progress. Please try again.' })
        if (problem) return res.status(409).json({ message: problem })

        if (fillsLastOpening) {
            await SideHustle.updateOne({ _id: listing._id }, { $set: { status: 'CLOSED', updatedAt: new Date() } })
            await logActivity({ adminId: req.user._id, activity: `All ${listing.openings} opening(s) filled, "${listing.title}" was closed automatically`, module: 'LISTINGS' })
        }

        const msg = app.decisionMessage
        const note = {
            APPROVED: { title: 'Application approved', message: `Congratulations! Your application to "${listing.title}" has been approved. Message from the employer: ${msg} When the work is done, submit your proof of completion under My Applications.` },
            REJECTED: { title: 'Application not approved', message: `Your application to "${listing.title}" was not approved. Reason: ${msg}` }
        }[applicationStatus]
        await createNotification({ userId: app.userId._id, notificationType: 'APPLICATION', ...note })

        try { await sendMail({ to: app.userId.email, ...decisionEmail({ name: app.userId.name, listingTitle: listing.title, status: applicationStatus, message: msg, siteUrl: publicClientUrl() }) }) } // best-effort, never blocks the decision
        catch (error) { console.error('[Mail] Decision email failed:', error.message) }

        await logActivity({ adminId: req.user._id, activity: `${applicationStatus === 'REJECTED' ? 'Rejected' : 'Approved'} application of ${app.userId.name} for "${listing.title}"`, module: 'APPLICATIONS' })
        return res.status(200).json({ message: 'Application updated', properties: { application: app } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}

// ── PROOF OF COMPLETED WORK ───────────────────────────────────────────────────

/** USER: submits proof that the approved work is done. APPROVED -> SUBMITTED. */
export const submitWork = async (req, res) => {
    try {
        const note = String(req.body.note || '').trim().slice(0, 1000)
        const checked = []
        for (const f of req.files || []) {
            const name = cleanFileName(f.originalname)
            const type = detectFileType(f.buffer, name, 'WORK')
            if (!type) return res.status(400).json({ message: unsupportedMessage(name, 'WORK') })
            checked.push({ name, mimeType: type.mimeType, size: f.size, buffer: f.buffer })
        }
        if (note.length < 10 && !checked.length) return res.status(400).json({ message: 'Describe what you completed (at least 10 characters) or attach proof of the finished work.' })
        const app = await Application.findOne({ _id: req.params.id, userId: req.user._id }).populate('sideHustleId', 'title employerId')
        if (!app) return res.status(404).json({ message: 'Application not found' })
        if (app.applicationStatus !== 'APPROVED') return res.status(409).json({ message: 'You can only submit work for an approved application that has not been submitted yet.' })

        const docs = checked.length ? await ApplicationFile.insertMany(checked.map((c) => ({ userId: req.user._id, applicationId: app._id, kind: 'SUBMISSION', originalName: c.name, mimeType: c.mimeType, size: c.size, data: c.buffer }))) : []
        const submission = { note, submittedAt: new Date(), attachments: docs.map((d) => ({ fileId: d._id, originalName: d.originalName, mimeType: d.mimeType, size: d.size })) }
        const saved = await Application.updateOne({ _id: app._id, applicationStatus: 'APPROVED' }, { $set: { applicationStatus: 'SUBMITTED', submission, reviewNote: '', updatedAt: new Date() } })
        if (!saved.modifiedCount) { await ApplicationFile.deleteMany({ _id: { $in: docs.map((d) => d._id) } }); return res.status(409).json({ message: 'This application just changed. Refresh and try again.' }) }
        if (app.sideHustleId?.employerId) await createNotification({ userId: app.sideHustleId.employerId, notificationType: 'APPLICATION', title: 'Work submitted for review', message: `${req.user.name} submitted proof of completed work for "${app.sideHustleId.title}". Review it under Applicants.` })
        await createNotification({ userId: req.user._id, notificationType: 'APPLICATION', title: 'Work submitted', message: `Your proof of completion for "${app.sideHustleId?.title}" was sent to the employer for verification.` })
        return res.status(200).json({ message: 'Work submitted for verification', properties: { application: { ...app.toObject(), applicationStatus: 'SUBMITTED', submission } } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}

/** EMPLOYER: accepts the submitted work (SUBMITTED -> COMPLETED, ready to pay) or asks for changes (back to APPROVED). */
export const reviewWork = async (req, res) => {
    try {
        const { decision } = req.body
        const message = String(req.body.message || '').trim().slice(0, 500)
        if (!['ACCEPT', 'REQUEST_CHANGES'].includes(decision)) return res.status(400).json({ message: 'Invalid decision' })
        if (message.length < 10) return res.status(400).json({ message: decision === 'ACCEPT' ? 'Add a short confirmation message for the worker (at least 10 characters).' : 'Tell the worker what to change (at least 10 characters).' })
        const app = await Application.findById(req.params.id).populate('userId', 'name').populate('sideHustleId', 'title employerId')
        if (!app || !app.sideHustleId || String(app.sideHustleId.employerId) !== String(req.user._id)) return res.status(404).json({ message: 'Application not found' })
        if (app.applicationStatus !== 'SUBMITTED') return res.status(409).json({ message: 'There is no submitted work to review for this application.' })
        const next = decision === 'ACCEPT' ? 'COMPLETED' : 'APPROVED'
        const saved = await Application.updateOne({ _id: app._id, applicationStatus: 'SUBMITTED' }, { $set: { applicationStatus: next, reviewNote: message, decidedAt: new Date(), decidedBy: req.user._id, updatedAt: new Date() } })
        if (!saved.modifiedCount) return res.status(409).json({ message: 'This application was just changed. Refresh and try again.' })
        if (app.userId) await createNotification({ userId: app.userId._id, notificationType: 'APPLICATION', ...(decision === 'ACCEPT'
            ? { title: 'Work verified', message: `The employer verified your work for "${app.sideHustleId.title}". Message: ${message} Payment will be sent by the employer and appear under Transactions.` }
            : { title: 'Changes requested', message: `The employer asked for changes on "${app.sideHustleId.title}". ${message} Fix them and submit again.` }) })
        await logActivity({ adminId: req.user._id, activity: `${decision === 'ACCEPT' ? 'Verified work of' : 'Requested changes from'} ${app.userId?.name || 'a deleted user'} for "${app.sideHustleId.title}"`, module: 'APPLICATIONS' })
        return res.status(200).json({ message: decision === 'ACCEPT' ? 'Work verified' : 'Changes requested', properties: { applicationStatus: next } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}

/**
 * EMPLOYER: starts the next round of paid work with the same worker. Only possible once the current round has been paid.
 * COMPLETED (paid) -> APPROVED again, with the employer's instructions for the new round. Earlier rounds stay on record.
 */
export const startNextRound = async (req, res) => {
    try {
        const message = String(req.body.message || '').trim().slice(0, 500)
        if (message.length < 10) return res.status(400).json({ message: 'Tell the worker what the next round is about (at least 10 characters).' })
        const app = await Application.findById(req.params.id).populate('userId', 'name').populate('sideHustleId', 'title employerId')
        if (!app || !app.sideHustleId || !app.userId || String(app.sideHustleId.employerId) !== String(req.user._id)) return res.status(404).json({ message: 'Application not found' })
        if (app.applicationStatus !== 'COMPLETED') return res.status(409).json({ message: 'Verify and pay the current round before starting the next one.' })
        const round = app.round || 1
        const paid = await Transaction.findOne({ applicationId: app._id, status: 'SUCCESS', round: round === 1 ? { $in: [1, null] } : round }).select('amount referenceNumber completedAt').lean()
        if (!paid) return res.status(409).json({ message: 'This round has not been paid yet. Pay it first, then start the next round.' })
        const finished = { round, submission: app.submission || undefined, reviewNote: app.reviewNote || '', amount: paid.amount, referenceNumber: paid.referenceNumber, paidAt: paid.completedAt || null }
        // Only one request can move the work from this round to the next
        const saved = await Application.updateOne({ _id: app._id, applicationStatus: 'COMPLETED', round: round === 1 ? { $in: [1, null] } : round }, { $set: { applicationStatus: 'APPROVED', round: round + 1, decisionMessage: message, reviewNote: '', decidedAt: new Date(), decidedBy: req.user._id, updatedAt: new Date() }, $unset: { submission: 1 }, $push: { pastRounds: finished } })
        if (!saved.modifiedCount) return res.status(409).json({ message: 'This application was just changed. Refresh and try again.' })
        await PaymentLock.deleteOne({ applicationId: app._id }).catch(() => {}) // the finished round's payment lock; the new round can be paid once again
        await createNotification({ userId: app.userId._id, notificationType: 'APPLICATION', title: `Round ${round + 1} started`, message: `The employer started round ${round + 1} of "${app.sideHustleId.title}". Message: ${message} Submit your proof of completion when it is done.` })
        await logActivity({ adminId: req.user._id, activity: `Started round ${round + 1} of "${app.sideHustleId.title}" with ${app.userId.name}`, module: 'APPLICATIONS' })
        return res.status(200).json({ message: `Round ${round + 1} started`, properties: { round: round + 1 } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}
