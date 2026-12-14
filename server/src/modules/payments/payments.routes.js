import express from 'express'
import { payWorker } from './payouts.controller.js'
import { capturePaypal,paymongoWebhook,listMyTransactions,listEmployerTransactions,listAllTransactions,verifyPayment } from './payments.controller.js'
import { getDemoPayment, confirmDemoPayment, declineDemoPayment, cancelDemoPayment, requestWorkerPayment } from './demo.controller.js'
import { guard } from '../../shared/middlewares/guard.js'
import { requireVerifiedEmployer } from '../employers/verifiedEmployer.js'
import { objectIdParam } from '../../shared/middlewares/objectIdParam.js'
const r=express.Router()
r.param('id', objectIdParam)
r.post('/pay',guard(['EMPLOYER']),requireVerifiedEmployer,payWorker)
r.get('/employer/me',guard(['EMPLOYER']),listEmployerTransactions)
r.get('/admin/all',guard(['ADMIN']),listAllTransactions) // read-only monitoring
r.get('/me',guard(['USER']),listMyTransactions)
// QR demo checkout: the two public routes are the "customer's phone" and are protected by an unguessable token
r.get('/demo/:token',getDemoPayment)
r.post('/demo/:token/confirm',confirmDemoPayment)
r.post('/demo/:token/decline',declineDemoPayment)
r.post('/request',guard(['USER']),requestWorkerPayment)
r.post('/:id/cancel',guard(['EMPLOYER','USER']),cancelDemoPayment)
r.post('/:id/verify',guard(['USER','EMPLOYER','ADMIN']),verifyPayment)
r.get('/paypal/capture',capturePaypal)
r.post('/paymongo/webhook',express.raw({type:'application/json'}),paymongoWebhook)
export default r
