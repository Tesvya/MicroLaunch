import mongoose from 'mongoose'
import Dispute from './models/dispute.model.js'
import Application from '../applications/models/application.model.js'
import SideHustle from '../sidehustles/models/side-hustle.model.js'
import { createNotification, notifyAdmins } from '../notifications/notifications.controller.js'
import { logActivity } from '../activitylogs/activitylogs.controller.js'

const CATEGORIES = ['FAKE_LISTING', 'PAYMENT', 'WORK_QUALITY', 'CONDUCT', 'OTHER']

/** USER or EMPLOYER: reports a problem about one of their own applications (or an employer's listing). */
export const createDispute = async (req, res) => {
    try {
        const role = req.user.roleId?.name
        const message = String(req.body.message || '').trim().slice(0, 1000)
        const category = CATEGORIES.includes(req.body.category) ? req.body.category : 'OTHER'
        if (message.length < 10) return res.status(400).json({ message: 'Please describe the problem (at least 10 characters).' })
        const { applicationId, sideHustleId } = req.body
        let app = null, listing = null, against = null
        if (applicationId) {
            app = mongoose.isValidObjectId(applicationId) ? await Application.findById(String(applicationId)).populate('sideHustleId', 'employerId title') : null
            const owner = app?.sideHustleId?.employerId
            const involved = app && (role === 'USER' ? String(app.userId) === String(req.user._id) : String(owner) === String(req.user._id))
            if (!involved) return res.status(404).json({ message: 'Application not found' })
            listing = app.sideHustleId; against = role === 'USER' ? owner : app.userId
        } else if (sideHustleId) { // a job seeker reporting a listing they find fraudulent
            if (role !== 'USER') return res.status(400).json({ message: 'Choose the application this is about.' })
            listing = mongoose.isValidObjectId(sideHustleId) ? await SideHustle.findById(String(sideHustleId)).select('employerId title') : null
            if (!listing) return res.status(404).json({ message: 'Listing not found' })
            against = listing.employerId
        } else return res.status(400).json({ message: 'Choose the application or listing this is about.' })
        if (await Dispute.exists({ raisedBy: req.user._id, applicationId: app?._id || null, sideHustleId: listing?._id || null, status: 'OPEN' })) return res.status(409).json({ message: 'You already have an open report about this. An administrator will respond soon.' })
        const d = await Dispute.create({ raisedBy: req.user._id, raisedByRole: role, applicationId: app?._id || null, sideHustleId: listing?._id || null, againstUserId: against || null, category, message })
        await logActivity({ adminId: req.user._id, activity: `Opened a ${category.toLowerCase().replace('_', ' ')} report about "${listing?.title || 'a listing'}"`, module: 'DISPUTES' })
        await notifyAdmins({ title: 'New report', message: `${req.user.name} filed a report (${category.toLowerCase().replace('_', ' ')})${listing?.title ? ` about "${listing.title}"` : ''}.`, link: '/admin/disputes' })
        return res.status(201).json({ message: 'Report sent to the administrators', properties: { dispute: d } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}

export const listMyDisputes = async (req, res) => {
    try { return res.status(200).json({ properties: { disputes: await Dispute.find({ raisedBy: req.user._id }).populate('sideHustleId', 'title').sort({ createdAt: -1 }) } }) }
    catch (error) { return res.status(500).json({ message: error.message }) }
}

export const listDisputes = async (req, res) => {
    try {
        const status = ['OPEN', 'RESOLVED', 'DISMISSED'].includes(req.query.status) ? req.query.status : null
        const disputes = await Dispute.find(status ? { status } : {}).populate('raisedBy', 'name email').populate('againstUserId', 'name email').populate('sideHustleId', 'title status').sort({ createdAt: -1 })
        return res.status(200).json({ properties: { disputes } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}

/** ADMIN: resolves or dismisses a report. The resolution is sent to the person who raised it. */
export const resolveDispute = async (req, res) => {
    try {
        const { decision } = req.body
        const resolution = String(req.body.resolution || '').trim().slice(0, 500)
        if (!['RESOLVED', 'DISMISSED'].includes(decision)) return res.status(400).json({ message: 'Invalid decision' })
        if (resolution.length < 10) return res.status(400).json({ message: 'Explain the outcome (at least 10 characters).' })
        const d = await Dispute.findOneAndUpdate({ _id: req.params.id, status: 'OPEN' }, { $set: { status: decision, resolution, resolvedBy: req.user._id, resolvedAt: new Date() } }, { new: true })
        if (!d) return res.status(409).json({ message: 'This report was not found or is already closed' })
        await createNotification({ userId: d.raisedBy, notificationType: 'SYSTEM', title: decision === 'RESOLVED' ? 'Your report was resolved' : 'Your report was reviewed', message: `Outcome from the administrator: ${resolution}` })
        await logActivity({ adminId: req.user._id, activity: `${decision === 'RESOLVED' ? 'Resolved' : 'Dismissed'} a ${d.category.toLowerCase().replace('_', ' ')} report`, module: 'DISPUTES' })
        return res.status(200).json({ message: 'Report closed', properties: { dispute: d } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}
