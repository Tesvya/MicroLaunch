import express from 'express'
import { payWorker } from './payouts.controller.js'
import { capturePaypal,paymongoWebhook,listMyTransactions,listEmployerTransactions,listAllTransactions,verifyPayment } from './payments.controller.js'
import { guard } from '../../shared/middlewares/guard.js'
import { requireVerifiedEmployer } from '../employers/verifiedEmployer.js'
import { objectIdParam } from '../../shared/middlewares/objectIdParam.js'
const r=express.Router()
r.param('id', objectIdParam)
r.post('/pay',guard(['EMPLOYER']),requireVerifiedEmployer,payWorker)
r.get('/employer/me',guard(['EMPLOYER']),listEmployerTransactions)
r.get('/admin/all',guard(['ADMIN']),listAllTransactions) // read-only monitoring
r.get('/me',guard(['USER']),listMyTransactions)
r.post('/:id/verify',guard(['USER','EMPLOYER','ADMIN']),verifyPayment)
r.get('/paypal/capture',capturePaypal)
r.post('/paymongo/webhook',express.raw({type:'application/json'}),paymongoWebhook)
export default r
