import mongoose from 'mongoose'
import PwdVerification from './models/pwd-verification.model.js'
import PwdFile from './models/pwd-file.model.js'
import UserProfile from './models/user-profile.model.js'
import { createNotification, notifyAdmins } from '../notifications/notifications.controller.js'
import { logActivity } from '../activitylogs/activitylogs.controller.js'
import { detectFileType, unsupportedMessage, cleanFileName } from '../applications/fileTypes.js'
import { attachmentHeader } from '../applications/applications.controller.js'
import { verifyDocuments, DOCUMENT_TYPES } from './idOcr.js'
import { parseTypes } from '../../shared/accessibility.js'

const ALREADY = 'Your ID is already verified or waiting for review.'

export const submitPwdProof = async (req, res) => {
    const userId = req.user._id
    let newIds = []
    try {
        const documentType = DOCUMENT_TYPES.includes(req.body.documentType) ? req.body.documentType : 'OTHER'
        const declared = documentType === 'PWD_ID' ? parseTypes(req.body.disabilityTypes) : [] // optional: the ID scan fills it in when the person does not
        if (!req.files?.length) return res.status(400).json({ message: 'Attach a photo or scan of your ID or supporting document.' })
        const checked = []
        for (const f of req.files) {
            const originalName = cleanFileName(f.originalname)
            const type = detectFileType(f.buffer, originalName, 'ID')
            if (!type) return res.status(400).json({ message: unsupportedMessage(originalName, 'ID') })
            checked.push({ userId, originalName, mimeType: type.mimeType, size: f.size, data: f.buffer })
        }
        if (await PwdVerification.exists({ userId, status: { $ne: 'REJECTED' } })) return res.status(409).json({ message: ALREADY })

        // Automatic check first: a clear match is approved on the spot, everything else waits for an administrator
        const ocr = await verifyDocuments({ files: checked.map((c) => ({ mimeType: c.mimeType, data: c.data })), documentType, fullName: req.user.name })
        // The person's own choice always wins. Otherwise use what the scan read from the ID.
        const disabilityTypes = declared.length ? declared : (documentType === 'PWD_ID' ? parseTypes(ocr.detectedTypes) : [])
        const typeSource = declared.length ? 'USER' : disabilityTypes.length ? 'ID_SCAN' : ''
        const docs = await PwdFile.insertMany(checked)
        newIds = docs.map((d) => d._id)
        const auto = Boolean(ocr.autoApprove)
        // Only a missing or REJECTED record matches. Any other record trips the unique index (11000), even in a race.
        const verification = await PwdVerification.findOneAndUpdate(
            { userId, status: 'REJECTED' },
            { $set: { status: auto ? 'APPROVED' : 'PENDING', documentType, disabilityTypes, typeSource, autoVerified: auto, ocr, files: docs.map((d) => ({ fileId: d._id, originalName: d.originalName, mimeType: d.mimeType, size: d.size })), rejectionReason: '', submittedAt: new Date(), decidedAt: auto ? new Date() : null, decidedBy: null } },
            { new: true, upsert: true }
        )
        const keep = newIds
        newIds = [] // now referenced by the record, so never clean these up below
        await PwdFile.deleteMany({ userId, _id: { $nin: keep } }) // drop the previously rejected proof
        await createNotification({ userId, notificationType: 'SYSTEM', ...(auto
            ? { title: 'ID verified', message: `Your ID was checked automatically and approved. You can now apply to side-hustles.${typeSource === 'ID_SCAN' ? ' We read your type of disability from the ID. You can change it on your profile.' : documentType === 'PWD_ID' && !disabilityTypes.length ? ' Please choose your type of disability on your profile so unsuitable work can be left out of your matches.' : ''}` }
            : { title: 'ID submitted for review', message: `Your ID could not be confirmed automatically, so an administrator will check it. ${ocr.note || ''}`.trim() }) })
        if (!auto) await notifyAdmins({ title: 'ID needs review', message: `${req.user.name} submitted an ID that could not be confirmed automatically.`, link: '/admin/id-verification' })
        if (auto) await logActivity({ adminId: userId, activity: `ID of ${req.user.name} verified automatically (${documentType}, confidence ${ocr.confidence})`, module: 'VERIFICATION' })
        return res.status(201).json({ message: auto ? 'ID verified automatically' : 'ID submitted for review', properties: { pwdVerification: verification } })
    } catch (error) {
        if (newIds.length) await PwdFile.deleteMany({ _id: { $in: newIds } }).catch(() => {})
        if (error.code === 11000) return res.status(409).json({ message: ALREADY })
        return res.status(500).json({ message: error.message })
    }
}

export const downloadPwdFile = async (req, res) => {
    try {
        const file = mongoose.isValidObjectId(req.params.fileId) ? await PwdFile.findById(req.params.fileId) : null
        const isAdmin = req.user.roleId?.name === 'ADMIN'
        if (!file || (!isAdmin && String(file.userId) !== String(req.user._id))) return res.status(404).json({ message: 'File not found' }) // employers never see a job seeker's ID
        res.setHeader('Content-Disposition', attachmentHeader(file.originalName))
        res.setHeader('Content-Type', file.mimeType)
        res.setHeader('Cache-Control', 'private, no-store')
        return res.send(file.data)
    } catch (error) { return res.status(500).json({ message: error.message }) }
}

export const listPwdVerifications = async (req, res) => {
    try {
        const status = ['PENDING', 'APPROVED', 'REJECTED'].includes(req.query.status) ? req.query.status : null
        const verifications = await PwdVerification.find(status ? { status } : {}).populate('userId', 'name email').sort({ submittedAt: -1 })
        return res.status(200).json({ properties: { verifications } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}

export const decidePwdVerification = async (req, res) => {
    try {
        const { decision } = req.body
        const reason = String(req.body.reason || '').trim().slice(0, 500)
        const fixedTypes = Array.isArray(req.body.disabilityTypes) ? parseTypes(req.body.disabilityTypes) : null // an admin may correct the declared types while deciding
        if (!['APPROVED', 'REJECTED'].includes(decision)) return res.status(400).json({ message: 'Invalid decision' })
        if (decision === 'REJECTED' && reason.length < 10) return res.status(400).json({ message: 'Please give a reason for the rejection (at least 10 characters).' })
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Verification not found' })
        const v = await PwdVerification.findOneAndUpdate(
            // An admin decides pending IDs, and may also revoke an approval (for example one the automatic check let through by mistake)
            { _id: req.params.id, $or: [{ status: 'PENDING' }, ...(decision === 'REJECTED' ? [{ status: 'APPROVED' }] : [])] },
            { $set: { ...(fixedTypes && decision === 'APPROVED' ? { disabilityTypes: fixedTypes, typeSource: 'ADMIN' } : {}), status: decision, autoVerified: false, rejectionReason: decision === 'REJECTED' ? reason : '', decidedAt: new Date(), decidedBy: req.user._id } },
            { new: true }
        ).populate('userId', 'name email')
        if (!v) return res.status(409).json({ message: 'This verification was not found or has already been decided' })
        if (v.userId) {
            if (decision === 'REJECTED') await UserProfile.updateOne({ userId: v.userId._id, userGroup: { $in: ['PWD', 'SENIOR_CITIZEN', 'STUDENT'] } }, { $set: { userGroup: 'OTHER', updatedAt: new Date() } })
            const note = decision === 'APPROVED'
                ? { title: 'ID verification approved', message: 'Your ID has been verified. You can now apply to side-hustles, and your group counts toward your matches.' }
                : { title: 'ID verification not approved', message: `Your ID was not approved. Reason: ${reason} You can submit a new one from My Profile.` }
            await createNotification({ userId: v.userId._id, notificationType: 'SYSTEM', ...note })
        }
        await logActivity({ adminId: req.user._id, activity: `${decision === 'APPROVED' ? 'Approved' : 'Rejected'} ID verification of ${v.userId?.name || 'a deleted user'}`, module: 'VERIFICATION' })
        return res.status(200).json({ message: 'Verification updated', properties: { verification: v } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}

/** The person updates the disability types on their PWD ID (for example if they only chose some). The change is logged for admins. */
export const updateMyDisabilityTypes = async (req, res) => {
    try {
        const types = parseTypes(req.body.disabilityTypes)
        if (!types.length) return res.status(400).json({ message: 'Choose at least one type.' })
        const v = await PwdVerification.findOneAndUpdate({ userId: req.user._id, status: { $in: ['PENDING', 'APPROVED'] }, documentType: 'PWD_ID' }, { $set: { disabilityTypes: types, typeSource: 'USER' } }, { new: true })
        if (!v) return res.status(404).json({ message: 'Submit your PWD ID first.' })
        await logActivity({ adminId: req.user._id, activity: `${req.user.name} updated the disability types on their PWD ID`, module: 'VERIFICATION' })
        return res.status(200).json({ message: 'Saved', properties: { pwdVerification: v } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}
