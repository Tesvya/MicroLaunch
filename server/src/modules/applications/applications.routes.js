import express from 'express'
import { applyToSideHustle, listMyApplications, cancelApplication, downloadAttachment, listAllApplications, listEmployerApplications, updateApplicationStatus, submitWork, reviewWork, startNextRound } from './applications.controller.js'
import { validateRequest } from '../../shared/middlewares/validateRequest.js'
import { createApplicationSchema, updateApplicationStatusSchema } from './applications.validator.js'
import { parseAttachments } from './uploads.js'
import { guard } from '../../shared/middlewares/guard.js'
import { requireVerifiedEmployer } from '../employers/verifiedEmployer.js'
import { objectIdParam } from '../../shared/middlewares/objectIdParam.js'
const r = express.Router()
r.param('id', objectIdParam)
// guard runs BEFORE the upload parser so anonymous requests never get their files read
r.post('/', guard(['USER']), parseAttachments, validateRequest(createApplicationSchema), applyToSideHustle)
r.get('/me', guard(['USER']), listMyApplications)
r.get('/files/:fileId', guard(['USER', 'EMPLOYER', 'ADMIN']), downloadAttachment)
r.patch('/:id/cancel', guard(['USER']), cancelApplication)
r.post('/:id/submit-work', guard(['USER']), parseAttachments, submitWork)
r.get('/employer/all', guard(['EMPLOYER']), listEmployerApplications)
r.patch('/:id/status', guard(['EMPLOYER']), requireVerifiedEmployer, validateRequest(updateApplicationStatusSchema), updateApplicationStatus)
r.patch('/:id/review-work', guard(['EMPLOYER']), requireVerifiedEmployer, reviewWork)
r.post('/:id/next-round', guard(['EMPLOYER']), requireVerifiedEmployer, startNextRound)
r.get('/admin/all', guard(['ADMIN']), listAllApplications) // read-only monitoring
export default r
