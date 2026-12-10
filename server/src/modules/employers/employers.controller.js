import mongoose from 'mongoose'
import EmployerProfile from './models/employer-profile.model.js'
import EmployerFile from './models/employer-file.model.js'
import { createNotification, notifyAdmins } from '../notifications/notifications.controller.js'
import { logActivity } from '../activitylogs/activitylogs.controller.js'
import { detectFileType, cleanFileName } from '../applications/fileTypes.js'
import { attachmentHeader } from '../applications/applications.controller.js'

const ALREADY = 'Your business is already verified or waiting for review.'
export const isValidPhone = (v) => { const raw = String(v || '').trim(); if (!/^\+?[0-9\s\-()]+$/.test(raw)) return false; const d = raw.replace(/\D/g, ''); return /^(63|0)9\d{9}$/.test(d) || /^(63|0)[2-8]\d{7,9}$/.test(d) }
const clip = (v, n) => String(v ?? '').trim().slice(0, n)

export const getMyEmployerProfile = async (req, res) => {
    try { return res.status(200).json({ properties: { employer: await EmployerProfile.findOne({ userId: req.user._id }) || null } }) }
    catch (error) { return res.status(500).json({ message: error.message }) }
}

/** EMPLOYER: submits (or, after a rejection, resubmits) business details and proof of legitimacy. */
export const submitEmployerProfile = async (req, res) => {
    const userId = req.user._id
    let newIds = []
    try {
        const businessName = clip(req.body.businessName, 120)
        if (businessName.length < 2) return res.status(400).json({ message: 'Business or employer name is required.' })
        if (!req.files?.length) return res.status(400).json({ message: 'Attach a business permit, valid ID or other document that proves who you are.' })
        const checked = []
        for (const f of req.files) {
            const originalName = cleanFileName(f.originalname)
            const type = detectFileType(f.buffer, originalName)
            if (!type) return res.status(400).json({ message: `"${originalName}" is not a supported file. Attach PDF, PNG, JPG or Word (.doc/.docx) files only.` })
            checked.push({ userId, originalName, mimeType: type.mimeType, size: f.size, data: f.buffer })
        }
        if (await EmployerProfile.exists({ userId, verificationStatus: { $ne: 'REJECTED' } })) return res.status(409).json({ message: ALREADY })

        if (!isValidPhone(req.body.contactNumber)) return res.status(400).json({ message: 'Enter a valid contact number, for example 0917 123 4567 or +63 917 123 4567.' })

        const docs = await EmployerFile.insertMany(checked)
        newIds = docs.map((d) => d._id)
        const fields = { businessName, businessType: clip(req.body.businessType, 80), contactNumber: clip(req.body.contactNumber, 40), address: clip(req.body.address, 200), description: clip(req.body.description, 600) }
        const record = await EmployerProfile.findOneAndUpdate(
            { userId, verificationStatus: 'REJECTED' },
            { $set: { ...fields, verificationStatus: 'PENDING', files: docs.map((d) => ({ fileId: d._id, originalName: d.originalName, mimeType: d.mimeType, size: d.size })), rejectionReason: '', submittedAt: new Date(), decidedAt: null, decidedBy: null } },
            { new: true, upsert: true, setDefaultsOnInsert: true }
        )
        const keep = newIds; newIds = []
        await EmployerFile.deleteMany({ userId, _id: { $nin: keep } })
        await notifyAdmins({ title: 'Employer awaiting verification', message: `${businessName} submitted business documents for verification.`, link: '/admin/employers' })
        return res.status(201).json({ message: 'Business details submitted for verification', properties: { employer: record } })
    } catch (error) {
        if (newIds.length) await EmployerFile.deleteMany({ _id: { $in: newIds } }).catch(() => {})
        if (error.code === 11000) return res.status(409).json({ message: ALREADY })
        return res.status(500).json({ message: error.message })
    }
}

export const downloadEmployerFile = async (req, res) => {
    try {
        const file = mongoose.isValidObjectId(req.params.fileId) ? await EmployerFile.findById(req.params.fileId) : null
        const isAdmin = req.user.roleId?.name === 'ADMIN'
        if (!file || (!isAdmin && String(file.userId) !== String(req.user._id))) return res.status(404).json({ message: 'File not found' })
        res.setHeader('Content-Disposition', attachmentHeader(file.originalName))
        res.setHeader('Content-Type', file.mimeType)
        res.setHeader('Cache-Control', 'private, no-store')
        return res.send(file.data)
    } catch (error) { return res.status(500).json({ message: error.message }) }
}

export const listEmployers = async (req, res) => {
    try {
        const status = ['PENDING', 'APPROVED', 'REJECTED'].includes(req.query.status) ? req.query.status : null
        const employers = await EmployerProfile.find(status ? { verificationStatus: status } : {}).populate('userId', 'name email isActive').sort({ submittedAt: -1 })
        return res.status(200).json({ properties: { employers } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}

export const decideEmployer = async (req, res) => {
    try {
        const { decision } = req.body
        const reason = clip(req.body.reason, 500)
        if (!['APPROVED', 'REJECTED'].includes(decision)) return res.status(400).json({ message: 'Invalid decision' })
        if (reason.length < 10) return res.status(400).json({ message: 'Please give the employer a reason for your decision (at least 10 characters).' })
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Employer not found' })
        const e = await EmployerProfile.findOneAndUpdate(
            { _id: req.params.id, verificationStatus: 'PENDING' },
            { $set: { verificationStatus: decision, rejectionReason: decision === 'REJECTED' ? reason : '', decidedAt: new Date(), decidedBy: req.user._id } },
            { new: true }
        ).populate('userId', 'name email')
        if (!e) return res.status(409).json({ message: 'This employer was not found or has already been decided' })
        if (e.userId) await createNotification({ userId: e.userId._id, notificationType: 'SYSTEM', ...(decision === 'APPROVED'
            ? { title: 'Employer account verified', message: `Your business "${e.businessName}" is verified. You can now post side-hustles, review applicants and pay workers. Note from the admin: ${reason}` }
            : { title: 'Employer verification not approved', message: `Your business details were not approved. Reason: ${reason} You can resubmit under My Business.` }) })
        await logActivity({ adminId: req.user._id, activity: `${decision === 'APPROVED' ? 'Verified' : 'Rejected'} employer "${e.businessName}"`, module: 'VERIFICATION' })
        return res.status(200).json({ message: 'Employer updated', properties: { employer: e } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}
