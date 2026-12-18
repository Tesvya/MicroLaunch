import express from 'express'
import { payWorker } from './payouts.controller.js'
import { capturePaypal,cancelPaypal,paymongoWebhook,listMyTransactions,listEmployerTransactions,listAllTransactions,verifyPayment } from './payments.controller.js'
import { getDemoPayment, confirmDemoPayment, declineDemoPayment, cancelDemoPayment, requestWorkerPayment } from './demo.controller.js'
import { getMyQr, saveMyQr, deleteMyQr, getMyQrImage, getPaymentQrImage, confirmQrPayment } from './qr.controller.js'
import { getMyPayoutAccount, saveMyPayoutAccount, deleteMyPayoutAccount, listMyPayouts, listAllPayouts, retryPayout, refreshOnePayout } from './payoutAccount.controller.js'
import { parseAttachments } from '../applications/uploads.js'
import { guard } from '../../shared/middlewares/guard.js'
import { requireVerifiedEmployer } from '../employers/verifiedEmployer.js'
import { objectIdParam } from '../../shared/middlewares/objectIdParam.js'
const r=express.Router()
r.param('id', objectIdParam)
r.post('/pay',guard(['EMPLOYER']),requireVerifiedEmployer,payWorker)
// Which real gateways have keys set, so the pay form only offers methods that will really charge
r.get('/methods',guard(['EMPLOYER']),(_req,res)=>res.status(200).json({properties:{paypal:!!(process.env.PAYPAL_CLIENT_ID&&process.env.PAYPAL_CLIENT_SECRET),paymongo:!!process.env.PAYMONGO_SECRET_KEY}}))
r.get('/employer/me',guard(['EMPLOYER']),listEmployerTransactions)
r.get('/admin/all',guard(['ADMIN']),listAllTransactions) // read-only monitoring
r.get('/me',guard(['USER']),listMyTransactions)
// QR demo checkout: the two public routes are the "customer's phone" and are protected by an unguessable token
r.get('/demo/:token',getDemoPayment)
r.post('/demo/:token/confirm',confirmDemoPayment)
r.post('/demo/:token/decline',declineDemoPayment)
r.post('/request',guard(['USER']),requestWorkerPayment)
// The worker's own payment QR code (upload once; employers scan it to pay)
r.get('/qr/me',guard(['USER']),getMyQr)
r.put('/qr/me',guard(['USER']),parseAttachments,saveMyQr)
r.delete('/qr/me',guard(['USER']),deleteMyQr)
r.get('/qr/me/image',guard(['USER']),getMyQrImage)
// The worker's payout account (where MICROLAUNCH sends their money) and their payouts
r.get('/payout-account/me',guard(['USER']),getMyPayoutAccount)
r.put('/payout-account/me',guard(['USER']),saveMyPayoutAccount)
r.delete('/payout-account/me',guard(['USER']),deleteMyPayoutAccount)
r.get('/payouts/me',guard(['USER']),listMyPayouts)
r.get('/payouts/admin/all',guard(['ADMIN']),listAllPayouts)
r.post('/payouts/:id/retry',guard(['ADMIN']),retryPayout)
r.post('/payouts/:id/refresh',guard(['ADMIN']),refreshOnePayout)
r.get('/:id/qr',guard(['EMPLOYER','USER','ADMIN']),getPaymentQrImage)
r.post('/:id/confirm',guard(['EMPLOYER']),requireVerifiedEmployer,confirmQrPayment)
r.post('/:id/cancel',guard(['EMPLOYER','USER']),cancelDemoPayment)
r.post('/:id/verify',guard(['USER','EMPLOYER','ADMIN']),verifyPayment)
r.get('/paypal/capture',capturePaypal)
r.get('/paypal/cancel',cancelPaypal)
r.post('/paymongo/webhook',express.raw({type:'application/json'}),paymongoWebhook)
export default r
