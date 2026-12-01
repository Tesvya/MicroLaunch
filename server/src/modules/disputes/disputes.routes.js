import express from 'express'
import { createDispute, listMyDisputes, listDisputes, resolveDispute } from './disputes.controller.js'
import { guard } from '../../shared/middlewares/guard.js'
import { objectIdParam } from '../../shared/middlewares/objectIdParam.js'
const r = express.Router()
r.param('id', objectIdParam)
r.post('/', guard(['USER', 'EMPLOYER']), createDispute)
r.get('/me', guard(['USER', 'EMPLOYER']), listMyDisputes)
r.get('/admin/all', guard(['ADMIN']), listDisputes)
r.patch('/:id/resolve', guard(['ADMIN']), resolveDispute)
export default r
