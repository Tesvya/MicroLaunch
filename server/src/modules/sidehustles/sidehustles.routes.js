import express from 'express'
import { createSideHustle, updateSideHustle, deleteSideHustle, listSideHustlesAdmin, listMySideHustles, moderateSideHustle, listActiveSideHustles, getSideHustleById } from './sidehustles.controller.js'
import { validateRequest } from '../../shared/middlewares/validateRequest.js'
import { createSideHustleSchema, updateSideHustleSchema } from './sidehustles.validator.js'
import { guard } from '../../shared/middlewares/guard.js'
import { requireVerifiedEmployer } from '../employers/verifiedEmployer.js'
import { objectIdParam } from '../../shared/middlewares/objectIdParam.js'
const r = express.Router()
r.param('id', objectIdParam)
r.get('/', guard(['USER']), listActiveSideHustles)
r.get('/mine', guard(['EMPLOYER']), listMySideHustles)
r.get('/admin/all', guard(['ADMIN']), listSideHustlesAdmin)
r.get('/:id', guard(['USER', 'EMPLOYER', 'ADMIN']), getSideHustleById)
r.post('/', guard(['EMPLOYER']), requireVerifiedEmployer, validateRequest(createSideHustleSchema), createSideHustle)
r.put('/:id', guard(['EMPLOYER']), requireVerifiedEmployer, validateRequest(updateSideHustleSchema), updateSideHustle)
r.delete('/:id', guard(['EMPLOYER']), requireVerifiedEmployer, deleteSideHustle)
r.patch('/:id/moderate', guard(['ADMIN']), moderateSideHustle)
export default r
