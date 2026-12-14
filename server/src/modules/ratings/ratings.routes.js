import express from 'express'
import { rateWorker, listMyRatings, getWorkerRatings } from './ratings.controller.js'
import { guard } from '../../shared/middlewares/guard.js'
import { requireVerifiedEmployer } from '../employers/verifiedEmployer.js'
import { objectIdParam } from '../../shared/middlewares/objectIdParam.js'
// Ratings flow one way: employers rate the workers they hired. Workers read what they received; employers read the ratings of people who applied to them.
const r = express.Router()
r.param('userId', objectIdParam)
r.post('/', guard(['EMPLOYER']), requireVerifiedEmployer, rateWorker)
r.get('/me', guard(['USER']), listMyRatings)
r.get('/worker/:userId', guard(['EMPLOYER', 'ADMIN']), getWorkerRatings)
export default r
