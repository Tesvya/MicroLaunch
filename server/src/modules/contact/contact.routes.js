import express from 'express'
import { sendContactMessage, contactSchema } from './contact.controller.js'
import { validateRequest } from '../../shared/middlewares/validateRequest.js'
const r = express.Router()
r.post('/', validateRequest(contactSchema), sendContactMessage)
export default r
