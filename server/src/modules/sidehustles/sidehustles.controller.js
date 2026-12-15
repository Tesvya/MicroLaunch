import mongoose from 'mongoose'
import SideHustle from './models/side-hustle.model.js'
import { logActivity } from '../activitylogs/activitylogs.controller.js'
import { createNotification } from '../notifications/notifications.controller.js'
import { withFilledCounts } from '../applications/filledCounts.js'
import Application from '../applications/models/application.model.js'
import { verifiedTypes } from '../profile/disability.js'
import { conflictsFor } from '../../shared/accessibility.js'
import { weeklyHours } from '../../shared/hours.js'
import { isValidSubcategory, CATEGORIES, LEGACY_ALIASES } from '../../shared/categories.js'
const subcategoryError = (category, subcategory) => (subcategory && !isValidSubcategory(category, subcategory) ? 'Choose a subcategory that belongs to the selected category.' : null)
const norm = (arr) => (arr||[]).map((s)=>String(s).trim().toLowerCase()).filter(Boolean)
const OWNER_EDITABLE = ['ACTIVE', 'CLOSED', 'DRAFT'] // SUSPENDED can only be changed by an admin
const clip = (v) => String(v ?? '').trim()

// ── EMPLOYER (verified, owner only) ──────────────────────────────────────────

export const createSideHustle = async (req, res) => {
    try {
        const p = req.validatedData.body
        const bad = subcategoryError(p.category?.[0], p.subcategory); if (bad) return res.status(400).json({ message: bad })
        if (p.hoursValue !== undefined) p.estimatedWeeklyHours = weeklyHours(p.hoursValue, p.hoursUnit, p.requiredDays?.length)
        p.subcategoryOther = p.subcategory === 'other' ? (p.subcategoryOther || '') : ''
        const s = await SideHustle.create({ ...p, requiredSkills: norm(p.requiredSkills), category: norm(p.category), employerId: req.user._id })
        await logActivity({ adminId: req.user._id, activity: `Employer posted listing: "${s.title}"`, module: 'LISTINGS' })
        return res.status(201).json({ message: 'Side-hustle listing created', properties: { sideHustle: s } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}
export const updateSideHustle = async (req, res) => {
    try {
        const { id } = req.params; const p = req.validatedData.body
        const current = await SideHustle.findOne({ _id: id, employerId: req.user._id }).select('status category subcategory requiredDays')
        if (!current) return res.status(404).json({ message: 'Not found' }) // also hides other employers' listings
        if (current.status === 'SUSPENDED') return res.status(403).json({ message: 'This listing was suspended by an administrator. Contact support to have it reviewed.' })
        const bad = subcategoryError(p.category?.[0] || current.category?.[0], p.subcategory); if (bad) return res.status(400).json({ message: bad })
        if (p.category && !('subcategory' in p)) p.subcategory = '' // a new category invalidates the old subcategory
        if (p.status && !OWNER_EDITABLE.includes(p.status)) return res.status(400).json({ message: 'Invalid status' })
        if (p.hoursValue !== undefined) p.estimatedWeeklyHours = weeklyHours(p.hoursValue, p.hoursUnit, (p.requiredDays || current.requiredDays || []).length)
        if ('subcategory' in p || 'subcategoryOther' in p) p.subcategoryOther = (p.subcategory ?? current.subcategory) === 'other' ? (p.subcategoryOther || '') : ''
        const upd = { ...p, updatedAt: new Date() }; if (p.requiredSkills) upd.requiredSkills = norm(p.requiredSkills); if (p.category) upd.category = norm(p.category)
        await SideHustle.updateOne({ _id: id, employerId: req.user._id }, { $set: upd })
        const s = await SideHustle.findById(id)
        await logActivity({ adminId: req.user._id, activity: `Employer updated listing: "${s.title}"`, module: 'LISTINGS' })
        return res.status(200).json({ message: 'Updated', properties: { sideHustle: s } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}
export const deleteSideHustle = async (req, res) => {
    try {
        const s = await SideHustle.findOne({ _id: req.params.id, employerId: req.user._id }).select('title')
        if (!s) return res.status(404).json({ message: 'Not found' })
        // Hired workers are paid through their listing, so it cannot disappear while they still have work with it
        if (await Application.exists({ sideHustleId: s._id, applicationStatus: { $in: ['APPROVED', 'SUBMITTED', 'COMPLETED'] } })) return res.status(409).json({ message: 'This listing has hired workers. Close it instead of deleting it, so you can still review their work and pay them.' })
        await SideHustle.deleteOne({ _id: s._id, employerId: req.user._id })
        await logActivity({ adminId: req.user._id, activity: `Employer deleted listing: "${s.title}"`, module: 'LISTINGS' })
        return res.status(200).json({ message: 'Deleted' })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}
export const listMySideHustles = async (req, res) => {
    try { return res.status(200).json({ properties: { sideHustles: await withFilledCounts(await SideHustle.find({ employerId: req.user._id }).sort({ createdAt: -1 }).lean()) } }) }
    catch (error) { return res.status(500).json({ message: error.message }) }
}

// ── ADMIN (moderation and monitoring only) ───────────────────────────────────

export const listSideHustlesAdmin = async (_req, res) => {
    try { return res.status(200).json({ properties: { sideHustles: await withFilledCounts(await SideHustle.find().populate('employerId', 'name email').sort({ createdAt: -1 }).lean()) } }) }
    catch (error) { return res.status(500).json({ message: error.message }) }
}
/** Suspends a listing that looks fraudulent or exploitative (reason required), or restores one after review. */
export const moderateSideHustle = async (req, res) => {
    try {
        const action = req.body.action
        const reason = clip(req.body.reason).slice(0, 500)
        if (!['SUSPEND', 'RESTORE'].includes(action)) return res.status(400).json({ message: 'Invalid action' })
        if (reason.length < 10) return res.status(400).json({ message: 'Please give a reason (at least 10 characters).' })
        const s = await SideHustle.findById(req.params.id)
        if (!s) return res.status(404).json({ message: 'Not found' })
        if (action === 'SUSPEND') { if (s.status === 'SUSPENDED') return res.status(409).json({ message: 'Already suspended' }); s.status = 'SUSPENDED'; s.moderation = { reason, by: req.user._id, at: new Date() } }
        else { if (s.status !== 'SUSPENDED') return res.status(409).json({ message: 'This listing is not suspended' }); s.status = 'ACTIVE'; s.moderation = undefined }
        s.updatedAt = new Date(); await s.save()
        if (s.employerId) await createNotification({ userId: s.employerId, notificationType: 'SYSTEM', title: action === 'SUSPEND' ? 'Listing suspended' : 'Listing restored', message: action === 'SUSPEND' ? `Your listing "${s.title}" was suspended by an administrator. Reason: ${reason}` : `Your listing "${s.title}" was reviewed and restored. Note: ${reason}` })
        await logActivity({ adminId: req.user._id, activity: `${action === 'SUSPEND' ? 'Suspended' : 'Restored'} listing: "${s.title}"`, module: 'LISTINGS' })
        return res.status(200).json({ message: action === 'SUSPEND' ? 'Listing suspended' : 'Listing restored', properties: { sideHustle: s } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}

// ── JOB SEEKERS ──────────────────────────────────────────────────────────────

export const listActiveSideHustles = async (req, res) => {
    try { const { category, subcategory, search } = req.query; const filter = { status: 'ACTIVE' }; if (category) { const cat = String(category).trim().toLowerCase(); const current = LEGACY_ALIASES[cat] || cat; filter.category = { $in: [current, ...Object.keys(LEGACY_ALIASES).filter((k) => LEGACY_ALIASES[k] === current)] } } if (subcategory) filter.subcategory = String(subcategory).trim().toLowerCase(); if (search) filter.title = { $regex: String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' }; const found = await SideHustle.find(filter).populate('employerId', 'name').sort({ createdAt: -1 }).lean()
        // For a verified PWD: say which jobs need something their disability rules out. Hidden unless they ask to see everything.
        const types = req.user.roleId?.name === 'USER' ? await verifiedTypes(req.user._id) : []
        let rows = found; let hiddenCount = 0
        if (types.length) {
            rows = found.map((l) => ({ ...l, accessConflicts: conflictsFor(types, l.workDemands) }))
            if (req.query.showAll !== 'true') { const kept = rows.filter((l) => !l.accessConflicts.length); hiddenCount = rows.length - kept.length; rows = kept }
        }
        return res.status(200).json({ properties: { sideHustles: await withFilledCounts(rows), hiddenForAccessibility: hiddenCount } }) }
    catch (error) { return res.status(500).json({ message: error.message }) }
}
export const getSideHustleById = async (req, res) => {
    try {
        const s = await SideHustle.findById(req.params.id).populate('employerId', 'name').lean()
        if (!s) return res.status(404).json({ message: 'Not found' })
        const role = req.user.roleId?.name
        // Job seekers only see live listings. Owners and admins can see their own / any listing in any state.
        if (role === 'USER' && s.status === 'DRAFT') return res.status(404).json({ message: 'Not found' })
        if (role === 'EMPLOYER' && String(s.employerId?._id) !== String(req.user._id)) return res.status(404).json({ message: 'Not found' })
        const out = (await withFilledCounts([s]))[0]
        if (role === 'USER') { const types = await verifiedTypes(req.user._id); if (types.length) out.accessConflicts = conflictsFor(types, s.workDemands) }
        return res.status(200).json({ properties: { sideHustle: out } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}
