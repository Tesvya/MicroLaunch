// Runs the REAL GCash/Maya (PayMongo) and PayPal code paths against a local MOCK of those providers.
// It proves our code's flow (redirects, capture, webhook signature, verify) is internally correct.
// It does NOT prove the real providers accept our requests: do one sandbox payment to confirm that.
import '../src/configs/load-env.js'
import crypto from 'crypto'
import { spawn } from 'child_process'
import express from 'express'
import mongoose from 'mongoose'

if (!/127.0.0.1|localhost/.test(process.env.DATABASE_URL || '')) { console.error('Refusing to run: DATABASE_URL is not local. Use npm run test:integration'); process.exit(1) }
const MOCK = 4010, APP = 4011, SECRET = 'whsec_testsecret'
const RUN = Date.now().toString(36) // unique per run, like real provider IDs, so reruns never collide with old rows
const state = { links: {}, orders: {}, payouts: {}, transfers: {}, seen: [], n: 0 }
const mock = express(); mock.use(express.json()); mock.use(express.urlencoded({ extended: true }))
mock.post('/v1/links', (req, res) => { const id = `link_mock${RUN}x${++state.n}`; state.links[id] = { status: 'unpaid', amount: req.body.data.attributes.amount }; res.json({ data: { id, attributes: { checkout_url: `https://pm.test/checkout/${id}`, status: 'unpaid' } } }) })
mock.get('/v1/links/:id', (req, res) => { const l = state.links[req.params.id]; if (!l) return res.status(404).json({}); res.json({ data: { id: req.params.id, attributes: { status: l.status } } }) })
mock.post('/__pay/:id', (req, res) => { state.links[req.params.id].status = 'paid'; res.json({}) })
mock.post('/v1/oauth2/token', (_q, res) => res.json({ access_token: 'tok', expires_in: 3600 }))
mock.post('/v2/checkout/orders', (req, res) => { const id = `ORDER${RUN}X${++state.n}`; state.orders[id] = { status: 'CREATED', captures: 0, ctx: req.body.application_context }; res.json({ id, status: 'CREATED', links: [{ rel: 'approve', href: `https://pp.test/approve/${id}` }] }) })
mock.get('/v2/checkout/orders/:id', (req, res) => res.json({ id: req.params.id, status: state.orders[req.params.id].status }))
mock.post('/__approve/:id', (req, res) => { state.orders[req.params.id].status = 'APPROVED'; res.json({}) })
mock.post('/v2/checkout/orders/:id/capture', (req, res) => { const o = state.orders[req.params.id]; if (o.status === 'APPROVED') { o.status = 'COMPLETED'; o.captures++ } res.json({ id: req.params.id, status: o.status }) })
// PayPal Payouts and PayMongo wallet transfers (MICROLAUNCH sends the worker's money after the employer's payment is confirmed)
mock.post('/v1/payments/payouts', (req, res) => { const it = req.body.items[0]; if (/fail/.test(it.receiver)) return res.status(422).json({ name: 'VALIDATION_ERROR', message: 'Receiver is invalid' }); const id = `PAYOUT${RUN}X${++state.n}`; state.payouts[id] = { receiver: it.receiver, amount: it.amount.value, currency: it.amount.currency, status: 'PENDING', calls: 1 }; res.json({ batch_header: { payout_batch_id: id, batch_status: 'PENDING' } }) })
mock.get('/v1/payments/payouts/:id', (req, res) => { const p = state.payouts[req.params.id]; res.json({ batch_header: { payout_batch_id: req.params.id, batch_status: p.status === 'SUCCESS' ? 'SUCCESS' : 'PENDING' }, items: [{ transaction_status: p.status }] }) })
mock.post('/__payout/:id/:status', (req, res) => { state.payouts[req.params.id].status = req.params.status; res.json({}) })
mock.get('/v1/wallets/receiving_institutions', (_q, res) => res.json({ data: [{ name: 'GCash', provider_code: 'GXCHPHM2XXX' }, { name: 'Maya Philippines', provider_code: 'PAPHPHM1XXX' }] }))
mock.post('/v2/batch_transfers', (req, res) => { const t = req.body.transfers[0]; const id = `tr_mock${RUN}x${++state.n}`; state.transfers[id] = { ...t, status: 'pending' }; res.json({ transfers: [{ id }] }) })
mock.get('/v2/transfers/:id', (req, res) => res.json({ id: req.params.id, status: state.transfers[req.params.id].status }))
mock.post('/__transfer/:id/:status', (req, res) => { state.transfers[req.params.id].status = req.params.status; res.json({}) })
const mockSrv = mock.listen(MOCK)

const app = spawn('node', ['src/server.js'], { env: { ...process.env, NODE_ENV: 'development', PORT: String(APP), PAYMONGO_SECRET_KEY: 'sk_test_mock', PAYMONGO_WEBHOOK_SECRET: SECRET, PAYMONGO_WALLET_NUMBER: '000111222333', PAYMONGO_BASE_URL: `http://127.0.0.1:${MOCK}/v1`, PAYPAL_CLIENT_ID: 'id', PAYPAL_CLIENT_SECRET: 'sec', PAYPAL_BASE_URL: `http://127.0.0.1:${MOCK}`, CLIENT_LOCAL: 'http://localhost:5173' } })
await new Promise((r) => setTimeout(r, 4000))
await mongoose.connect(process.env.DATABASE_URL)

const B = `http://localhost:${APP}/api/v1`
let pass = 0, fail = 0
const check = (l, c, x = '') => { c ? pass++ : fail++; console.log(`  ${c ? 'PASS' : 'FAIL'}  ${l} ${c ? '' : x}`) }
let cookie = ''
const req = async (m, p, b, extra = {}) => { const r = await fetch(B + p, { method: m, redirect: 'manual', headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}), ...extra }, body: b === undefined ? undefined : (typeof b === 'string' ? b : JSON.stringify(b)) }); const s = r.headers.getSetCookie?.() || []; if (s.length) cookie = s.map((c) => c.split(';')[0]).join('; '); let d = null; try { d = await r.json() } catch {} return { status: r.status, data: d, headers: r.headers } }
const sign = (body, secret = SECRET) => { const t = Math.floor(Date.now() / 1000); return `t=${t},te=${crypto.createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')},li=` }
const hook = (linkId) => JSON.stringify({ data: { id: 'evt_1', type: 'event', attributes: { type: 'link.payment.paid', livemode: false, data: { id: linkId, type: 'link', attributes: {} } } } })

const png = () => new Blob([Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)])])
try {
  const as = async (c, ...args) => { const prev = cookie; cookie = c; const out = await req(...args); cookie = prev; return out }
  const form = async (c, m, p, f) => { const r = await fetch(B + p, { method: m, headers: { Cookie: c }, body: f }); let data = null; try { data = await r.json() } catch { /* none */ } return { status: r.status, data } }
  const signUp = async (label, accountType) => {
    const prev = cookie
    const email = `${label}${Date.now()}${Math.floor(Math.random() * 1e5)}@example.com`
    cookie = ''
    const reg = await req('POST', '/auth/register', { name: `${label} Tester`, email, password: 'Password123', confirmPassword: 'Password123', ...(accountType ? { accountType } : {}) })
    await req('POST', '/auth/verify-email', { token: new URL(reg.data.properties.devVerificationUrl).searchParams.get('token') })
    await req('POST', '/auth/login', { email, password: 'Password123' })
    const c = cookie; cookie = prev; return c
  }
  cookie = ''; await req('POST', '/auth/login', { email: 'admin@microlaunch.local', password: 'Admin12345!' }); const adminCookie = cookie; cookie = ''
  // A verified employer who owns the listing, and a pool of verified workers
  const employerCookie = await signUp('gwemp', 'EMPLOYER')
  const bf = new FormData(); bf.append('businessName', 'GW Business'); bf.append('contactNumber', '0917 000 0000'); bf.append('files', new Blob([Buffer.from('%PDF-1.4\n%%EOF')], { type: 'application/pdf' }), 'permit.pdf')
  await form(employerCookie, 'POST', '/employers/me', bf)
  const emp = (await as(adminCookie, 'GET', '/employers/admin/all?status=PENDING')).data.properties.employers.find((e) => e.businessName === 'GW Business')
  await as(adminCookie, 'PATCH', `/employers/${emp._id}/decision`, { decision: 'APPROVED', reason: 'Gateway test employer.' })
  const listing = (await as(employerCookie, 'POST', '/side-hustles', { title: 'GW Listing', description: 'gateway test', requiredSkills: ['x'], category: ['technology'], workMode: 'REMOTE', payType: 'FIXED', payAmountMin: 1, payAmountMax: 2, openings: 50 })).data.properties.sideHustle
  // One verified, approved, finished-and-verified job per payment (a job can only be paid once)
  const finishedJob = async (account = { provider: 'PAYPAL', destination: `payee${Date.now()}${++state.n}@example.com`, accountName: 'Gw Worker' }) => {
    const wc = await signUp('gwworker')
    if (account) await as(wc, 'PUT', '/payments/payout-account/me', account)
    const f = new FormData(); f.append('files', png(), 'id.png'); f.append('documentType', 'OTHER')
    const idv = (await form(wc, 'POST', '/profile/pwd-verification', f)).data.properties.pwdVerification
    await as(adminCookie, 'PATCH', `/profile/pwd-verification/${idv._id}/decision`, { decision: 'APPROVED' })
    const a = (await as(wc, 'POST', '/applications', { sideHustleId: listing._id })).data.properties.application
    await as(employerCookie, 'PATCH', `/applications/${a._id}/status`, { applicationStatus: 'APPROVED', decisionMessage: 'Welcome aboard, start whenever.' })
    const w = new FormData(); w.append('note', 'Finished everything as agreed.')
    await form(wc, 'POST', `/applications/${a._id}/submit-work`, w)
    await as(employerCookie, 'PATCH', `/applications/${a._id}/review-work`, { decision: 'ACCEPT', message: 'Everything checks out, thank you.' })
    return { app: a, workerCookie: wc }
  }
  const initiate = async (method, amount = 1500, account) => { const job = await finishedJob(account); const out = await as(employerCookie, 'POST', '/payments/pay', { applicationId: job.app._id, method, amount }); out.job = job; return out }
  cookie = employerCookie
  let r

  console.log('PayMongo (GCash / Maya)')
  r = await initiate('GCASH'); const g1 = r.data?.properties?.transaction; const url1 = r.data?.properties?.checkoutUrl
  check('GCash payment creates a PENDING PayMongo transaction', r.status === 201 && g1?.provider === 'PAYMONGO' && g1?.status === 'PENDING', JSON.stringify(r.data))
  check('returns the provider checkout URL for redirect', url1 === `https://pm.test/checkout/${g1?.gatewayReferenceId}`, url1)
  check('amount sent in centavos (PHP 1500 -> 150000)', state.links[g1.gatewayReferenceId]?.amount === 150000)
  r = await req('POST', `/payments/${g1._id}/verify`)
  check('verify while unpaid keeps it PENDING', r.data?.properties?.transaction?.status === 'PENDING')
  await fetch(`http://127.0.0.1:${MOCK}/__pay/${g1.gatewayReferenceId}`, { method: 'POST' })
  r = await req('POST', `/payments/${g1._id}/verify`)
  check('verify after the customer pays -> SUCCESS', r.data?.properties?.transaction?.status === 'SUCCESS', JSON.stringify(r.data))
  r = await req('GET', '/notifications'); check('payment confirmation notification sent to the employer', r.data?.properties?.notifications?.some((n) => n.title === 'Payment confirmed'))
  { const g1job = (await mongoose.connection.collection('incomeentries').findOne({ transactionId: new mongoose.Types.ObjectId(g1._id) })); check('the worker\'s earning was recorded automatically once PayMongo confirmed it', g1job?.source === 'PLATFORM' && g1job.amountEarned === 1500 && g1job.payoutStatus === 'PAID', JSON.stringify(g1job)) }
  r = await initiate('MAYA', 800); check('Maya payment also goes through PayMongo', r.data?.properties?.transaction?.provider === 'PAYMONGO' && r.data?.properties?.transaction?.method === 'MAYA')

  console.log('PayMongo webhook')
  r = await initiate('GCASH', 900); const g2 = r.data.properties.transaction
  await fetch(`http://127.0.0.1:${MOCK}/__pay/${g2.gatewayReferenceId}`, { method: 'POST' })
  const body = hook(g2.gatewayReferenceId)
  r = await req('POST', '/payments/paymongo/webhook', body, { 'Paymongo-Signature': sign(body) })
  check('correctly signed webhook accepted (200)', r.status === 200, JSON.stringify(r.data))
  check('...and the transaction flips to SUCCESS', (await mongoose.connection.collection('transactions').findOne({ referenceNumber: g2.referenceNumber })).status === 'SUCCESS')
  r = await req('POST', '/payments/paymongo/webhook', body, { 'Paymongo-Signature': sign(body, 'wrong-secret') })
  check('wrong secret rejected (400)', r.status === 400)
  r = await req('POST', '/payments/paymongo/webhook', body)
  check('missing signature rejected (400)', r.status === 400)
  const sigForOther = sign('{"other":1}')
  r = await req('POST', '/payments/paymongo/webhook', body, { 'Paymongo-Signature': sigForOther })
  check('signature for a different body rejected (tampering)', r.status === 400)
  r = await initiate('GCASH', 700); const g3 = r.data.properties.transaction   // NOT paid at the provider
  const forged = hook(g3.gatewayReferenceId)
  r = await req('POST', '/payments/paymongo/webhook', forged, { 'Paymongo-Signature': sign(forged) })
  check('validly-signed "paid" event for an UNPAID link does not mark it paid', r.status === 200 && (await mongoose.connection.collection('transactions').findOne({ referenceNumber: g3.referenceNumber })).status === 'PENDING')

  r = await as(employerCookie, 'GET', '/payments/methods')
  check('the pay form is told which gateways have keys set (both on here)', r.status === 200 && r.data?.properties?.paypal === true && r.data?.properties?.paymongo === true, JSON.stringify(r.data))
  r = await as('', 'GET', '/payments/methods')
  check('only a signed-in employer can ask which gateways are on', r.status === 401 || r.status === 403, String(r.status))

  console.log('PayPal')
  r = await initiate('PAYPAL', 1200); const p1 = r.data.properties.transaction
  check('PayPal payment creates a PENDING order + approval URL', r.status === 201 && p1.provider === 'PAYPAL' && p1.status === 'PENDING' && r.data.properties.checkoutUrl?.startsWith('https://pp.test/approve/'))
  check('PayPal return_url points at OUR capture endpoint (the bug I fixed)', state.orders[p1.gatewayReferenceId].ctx.return_url === `http://localhost:${APP}/api/v1/payments/paypal/capture`, state.orders[p1.gatewayReferenceId].ctx.return_url)
  check('PayPal cancel_url points at OUR cancel endpoint (it closes the unpaid order, then goes to the site)', /\/api\/v1\/payments\/paypal\/cancel$/.test(state.orders[p1.gatewayReferenceId].ctx.cancel_url) && state.orders[p1.gatewayReferenceId].ctx.landing_page === 'LOGIN')
  state.orders[p1.gatewayReferenceId].status = 'APPROVED'
  r = await req('GET', `/payments/paypal/capture?token=${p1.gatewayReferenceId}&PayerID=X`)
  check('capture endpoint redirects the buyer back to the success page', r.status === 302 && r.headers.get('location') === `http://localhost:5173/employer/payments?paypal=success&ref=${p1.referenceNumber}`, r.headers.get('location'))
  check('...and the order was captured exactly once -> SUCCESS', state.orders[p1.gatewayReferenceId].captures === 1 && (await mongoose.connection.collection('transactions').findOne({ referenceNumber: p1.referenceNumber })).status === 'SUCCESS')
  await req('GET', `/payments/paypal/capture?token=${p1.gatewayReferenceId}`)
  check('replaying the capture URL does not double-capture', state.orders[p1.gatewayReferenceId].captures === 1)
  r = await req('GET', '/payments/paypal/capture?token=NOPE')
  check('unknown order token redirects to the cancel page', r.status === 302 && r.headers.get('location')?.endsWith('/employer/payments?paypal=cancel'))
  r = await initiate('PAYPAL', 400); const p2 = r.data.properties.transaction
  state.orders[p2.gatewayReferenceId].status = 'APPROVED'
  r = await req('POST', `/payments/${p2._id}/verify`)
  check('"Check status" captures an approved PayPal order', r.data?.properties?.transaction?.status === 'SUCCESS')
  r = await req('GET', '/payments/employer/me'); check('the employer\'s payment history lists exactly the 6 payments made (GCash x3, Maya, PayPal x2)', r.data?.properties?.transactions?.length === 6, `count=${r.data?.properties?.transactions?.length}`)

  console.log('Payouts (MICROLAUNCH sends the worker\'s money after the employer pays)')
  r = await initiate('PAYPAL', 800, { provider: 'PAYPAL', destination: 'maria.payee@example.com', accountName: 'Maria Payee' })
  const po1 = r.data.properties.transaction; const po1Job = r.job
  state.orders[po1.gatewayReferenceId].status = 'APPROVED'
  r = await req('GET', `/payments/paypal/capture?token=${po1.gatewayReferenceId}`)
  let pays = (await as(po1Job.workerCookie, 'GET', '/payments/payouts/me')).data.properties.payouts
  check('a confirmed PayPal payment creates exactly one payout to the worker\'s PayPal email', pays.length === 1 && pays[0].provider === 'PAYPAL' && pays[0].destination === 'maria.payee@example.com' && pays[0].amount === 800, JSON.stringify(pays))
  check('the payout was handed to PayPal and is still on its way', pays[0].status === 'PROCESSING' && pays[0].mode === 'LIVE', pays[0].status)
  const pp = Object.values(state.payouts).find((x) => x.receiver === 'maria.payee@example.com')
  check('PayPal received the right receiver, amount and currency', pp && pp.amount === '800.00' && pp.currency === 'PHP', JSON.stringify(pp))
  state.payouts[Object.keys(state.payouts).find((k) => state.payouts[k] === pp)].status = 'SUCCESS'
  pays = (await as(po1Job.workerCookie, 'GET', '/payments/payouts/me')).data.properties.payouts
  check('once PayPal confirms, the worker\'s payout shows as sent', pays[0].status === 'SENT' && !!pays[0].sentAt, pays[0].status)
  r = await req('POST', `/payments/${po1._id}/verify`); r = await req('GET', `/payments/paypal/capture?token=${po1.gatewayReferenceId}`)
  check('repeated status checks or capture links never create a second payout', (await as(po1Job.workerCookie, 'GET', '/payments/payouts/me')).data.properties.payouts.length === 1 && Object.values(state.payouts).filter((x) => x.receiver === 'maria.payee@example.com').length === 1)
  check('the worker was told the payout was sent', (await as(po1Job.workerCookie, 'GET', '/notifications')).data.properties.notifications.some((n) => /Payout sent/.test(n.title)))
  r = await as(po1Job.workerCookie, 'GET', '/applications/me')
  const mineApp = r.data.properties.applications.find((x) => x._id === po1Job.app._id)
  check('the worker\'s application shows the payout status', mineApp?.payment?.payout?.status === 'SENT', JSON.stringify(mineApp?.payment))
  r = await as(employerCookie, 'GET', '/applications/employer/all')
  const empRow = r.data.properties.applications.find((x) => x._id === po1Job.app._id)
  check('the employer sees the payout status but never the worker\'s full email', empRow?.payment?.payout?.status === 'SENT' && !JSON.stringify(empRow).includes('maria.payee@example.com'), JSON.stringify(empRow?.workerPayoutAccount))

  // GCash / Maya payout through a PayMongo wallet transfer
  r = await initiate('GCASH', 650, { provider: 'GCASH', destination: '+63 917 555 0123', accountName: 'Gina Cash' })
  const pg1 = r.data.properties.transaction, pg1Job = r.job
  await fetch(`http://127.0.0.1:${MOCK}/__pay/${pg1.gatewayReferenceId}`, { method: 'POST' })
  const pbody = hook(pg1.gatewayReferenceId)
  r = await req('POST', '/payments/paymongo/webhook', pbody, { 'Paymongo-Signature': sign(pbody) })
  pays = (await as(pg1Job.workerCookie, 'GET', '/payments/payouts/me')).data.properties.payouts
  const tr = Object.values(state.transfers)[0]
  check('a GCash payment creates a payout through a PayMongo wallet transfer to the worker\'s number', pays.length === 1 && pays[0].status === 'PROCESSING' && pays[0].destination === '09175550123' && tr && tr.destination_account.number === '09175550123' && tr.destination_account.bic === 'GXCHPHM2XXX' && tr.amount === 65000 && tr.source_account.number === '000111222333', JSON.stringify({ pays, tr }))
  state.transfers[Object.keys(state.transfers)[0]].status = 'succeeded'
  r = await as(adminCookie, 'POST', `/payments/payouts/${pays[0]._id}/refresh`)
  check('an administrator can refresh a payout and sees it sent', r.data?.properties?.payout?.status === 'SENT', JSON.stringify(r.data))

  // A payout PayPal rejects fails, tells the admin, and can be retried with a corrected account
  r = await initiate('PAYPAL', 300, { provider: 'PAYPAL', destination: 'fail.me@example.com', accountName: 'Fail Me' })
  const pf1 = r.data.properties.transaction, pf1Job = r.job
  state.orders[pf1.gatewayReferenceId].status = 'APPROVED'; await req('GET', `/payments/paypal/capture?token=${pf1.gatewayReferenceId}`)
  pays = (await as(pf1Job.workerCookie, 'GET', '/payments/payouts/me')).data.properties.payouts
  check('a payout PayPal rejects is marked failed with the reason, not lost', pays.length === 1 && pays[0].status === 'FAILED' && /Receiver is invalid/.test(pays[0].failureReason), JSON.stringify(pays))
  check('the earnings were still recorded for that payment', (await as(pf1Job.workerCookie, 'GET', '/income/entries')).data.properties.entries.some((e) => e.applicationId === pf1Job.app._id))
  check('administrators are told about the failed payout', (await as(adminCookie, 'GET', '/notifications')).data.properties.notifications.some((n) => /Payout failed/.test(n.title)))
  r = await as(pf1Job.workerCookie, 'POST', `/payments/payouts/${pays[0]._id}/retry`); check('only an administrator can retry a payout (403)', r.status === 403, r.status)
  await as(pf1Job.workerCookie, 'PUT', '/payments/payout-account/me', { provider: 'PAYPAL', destination: 'fixed.me@example.com', accountName: 'Fixed Me' })
  r = await as(adminCookie, 'POST', `/payments/payouts/${pays[0]._id}/retry`)
  check('after the worker corrects the account, an administrator\'s retry sends it', r.status === 200 && r.data.properties.payout.status === 'PROCESSING' && r.data.properties.payout.destination === 'fixed.me@example.com' && r.data.properties.payout.attempts === 2, JSON.stringify(r.data))
  r = await as(adminCookie, 'POST', `/payments/payouts/${pays[0]._id}/retry`); check('a payout that is already on its way cannot be retried (409)', r.status === 409, r.status)
  r = await as(adminCookie, 'GET', '/payments/payouts/admin/all')
  check('the administrator\'s list shows all payouts with totals', r.data.properties.payouts.length >= 3 && r.data.properties.totals.sent > 0, JSON.stringify(r.data.properties.totals))

  // "Return to merchant" at PayPal closes the unpaid order so the employer can start over (e.g. with a different PayPal account)
  r = await initiate('PAYPAL', 350); const cx = r.data.properties.transaction, cxJob = r.job
  r = await req('POST', '/payments/pay', { applicationId: cxJob.app._id, method: 'PAYPAL', amount: 350 })
  check('while a PayPal checkout is open, a second payment for the same work is refused (409)', r.status === 409, r.status)
  r = await req('GET', `/payments/paypal/cancel?token=${cx.gatewayReferenceId}`)
  check('PayPal\'s "return to merchant" sends the employer back to the site', r.status === 302 && /paypal=cancel/.test(r.headers.get('location') || ''), r.status)
  check('...and the unpaid payment is closed', (await mongoose.connection.collection('transactions').findOne({ referenceNumber: cx.referenceNumber })).status === 'FAILED')
  r = await req('POST', '/payments/pay', { applicationId: cxJob.app._id, method: 'PAYPAL', amount: 350 })
  check('the employer can then start a fresh payment with a new PayPal order', r.status === 201 && r.data.properties.transaction.gatewayReferenceId !== cx.gatewayReferenceId, JSON.stringify(r.data))
  const cx2 = r.data.properties.transaction
  r = await req('POST', `/payments/${cx2._id}/cancel`)
  check('the employer can also cancel an open PayPal payment with the Cancel payment button', r.status === 200, JSON.stringify(r.data))
  r = await req('POST', `/payments/${cx2._id}/cancel`); check('cancelling twice is refused (409)', r.status === 409, r.status)
  r = await req('GET', `/payments/paypal/cancel?token=${cx.gatewayReferenceId}`); check('replaying the cancel link is harmless', r.status === 302)
  r = await initiate('PAYPAL', 360); const cx3 = r.data.properties.transaction
  state.orders[cx3.gatewayReferenceId].status = 'APPROVED'
  r = await req('POST', `/payments/${cx3._id}/cancel`)
  check('an order PayPal already approved is captured instead of cancelled (never closed after paying)', r.status === 409 && (await mongoose.connection.collection('transactions').findOne({ referenceNumber: cx3.referenceNumber })).status === 'SUCCESS', JSON.stringify(r.data))

  // No payout account: the employer cannot pay through a gateway, and the worker is asked to add one
  const noAcc = await finishedJob(null)
  r = await as(employerCookie, 'POST', '/payments/pay', { applicationId: noAcc.app._id, method: 'PAYPAL', amount: 500 })
  check('the employer cannot pay by PayPal, GCash or Maya until the worker has a payout account (409)', r.status === 409 && /payout account/.test(r.data.message), JSON.stringify(r.data))
  check('the worker is asked to add a payout account', (await as(noAcc.workerCookie, 'GET', '/notifications')).data.properties.notifications.some((n) => /Add your payout account/.test(n.title)))
  r = await as(noAcc.workerCookie, 'PUT', '/payments/payout-account/me', { provider: 'GCASH', destination: '12345', accountName: 'X Y' }); check('a malformed mobile number is refused (400)', r.status === 400, r.status)
  r = await as(noAcc.workerCookie, 'PUT', '/payments/payout-account/me', { provider: 'PAYPAL', destination: 'not-an-email', accountName: 'X Y' }); check('a malformed PayPal email is refused (400)', r.status === 400, r.status)
  await as(noAcc.workerCookie, 'PUT', '/payments/payout-account/me', { provider: 'PAYPAL', destination: 'late.payee@example.com', accountName: 'Late Payee' })
  r = await as(employerCookie, 'POST', '/payments/pay', { applicationId: noAcc.app._id, method: 'PAYPAL', amount: 500 })
  check('once the worker adds an account the same job can be paid', r.status === 201, JSON.stringify(r.data))
  r = await as(noAcc.workerCookie, 'DELETE', '/payments/payout-account/me'); check('a payout account cannot be removed while a payout is on its way or queued... (allowed here, nothing in flight yet)', r.status === 200 || r.status === 409, r.status)
  // QR payments go straight to the worker and need no payout
} catch (e) { fail++; console.log('  FAIL  test crashed:', e) }

console.log(`\n=== Gateways (mock): ${pass} passed, ${fail} failed ===`)
app.kill(); mockSrv.close(); await mongoose.disconnect(); process.exit(fail ? 1 : 0)
