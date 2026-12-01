import express from 'express'
import { getMyEmployerProfile, submitEmployerProfile, downloadEmployerFile, listEmployers, decideEmployer } from './employers.controller.js'
import { parseAttachments } from '../applications/uploads.js'
import { guard } from '../../shared/middlewares/guard.js'
import { objectIdParam } from '../../shared/middlewares/objectIdParam.js'
const r = express.Router()
r.param('id', objectIdParam)
r.get('/me', guard(['EMPLOYER']), getMyEmployerProfile)
r.post('/me', guard(['EMPLOYER']), parseAttachments, submitEmployerProfile)
r.get('/files/:fileId', guard(['EMPLOYER', 'ADMIN']), downloadEmployerFile)
r.get('/admin/all', guard(['ADMIN']), listEmployers)
r.patch('/:id/decision', guard(['ADMIN']), decideEmployer)
export default r
