import express from 'express'
import { suggestPlaces } from './places.controller.js'
import { guard } from '../../shared/middlewares/guard.js'
const r = express.Router()
r.get('/suggest', guard(['USER', 'EMPLOYER', 'ADMIN']), suggestPlaces)
export default r
