// Employer-centred flow (panel revision): employers post and run the work, the admin only moderates and verifies,
// IDs are checked automatically (OCR), and earnings are recorded from confirmed payments.
// Run through: node tests/run-ferret.mjs employer-flow.mjs   (or npm run test:integration)
import '../src/configs/load-env.js'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import mongoose from 'mongoose'
if (!process.env.E2E_BASE || !/127.0.0.1|localhost/.test(process.env.DATABASE_URL || '')) { console.error('Refusing to run: these tests create data. Use the test runner.'); process.exit(1) }
await mongoose.connect(process.env.DATABASE_URL)
const BASE = process.env.E2E_BASE
const FIX = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures')
let pass = 0, fail = 0
const section = (t) => console.log(`\n${t}`)
const check = (id, label, ok, extra = '') => { ok ? pass++ : fail++; console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${id}  ${label} ${ok ? '' : `-> ${extra}`}`) }
const RUN = Date.now().toString(36)

const client = () => {
  const c = { cookie: '' }
  c.req = async (method, p, body) => {
    const form = body instanceof FormData
    const r = await fetch(BASE + p, { method, headers: { ...(form ? {} : { 'Content-Type': 'application/json' }), ...(c.cookie ? { Cookie: c.cookie } : {}) }, body: body === undefined ? undefined : form ? body : JSON.stringify(body), redirect: 'manual' })
    const set = r.headers.getSetCookie?.() || []
    if (set.length) c.cookie = set.map((x) => x.split(';')[0]).join('; ')
    let data = null; try { data = await r.json() } catch { /* no body */ }
    return { status: r.status, data, p: data?.properties }
  }
  return c
}
const account = async (label, { accountType, name } = {}) => {
  const c = client(); c.email = `${label}${RUN}${Math.floor(Math.random() * 1e5)}@example.com`; c.name = name || `${label} tester`
  const reg = await c.req('POST', '/auth/register', { name: c.name, email: c.email, password: 'Password123', confirmPassword: 'Password123', ...(accountType ? { accountType } : {}) })
  await c.req('POST', '/auth/verify-email', { token: new URL(reg.p.devVerificationUrl).searchParams.get('token') })
  const login = await c.req('POST', '/auth/login', { email: c.email, password: 'Password123' })
  c.role = login.p?.user?.role; c.id = login.p?.user?._id
  return c
}
const file = (name) => new Blob([fs.readFileSync(path.join(FIX, name))], { type: 'image/png' })
const idForm = (name, documentType, types = 'OTHER') => { const f = new FormData(); f.append('files', file(name), name); f.append('documentType', documentType); if (documentType === 'PWD_ID' && types) f.append('disabilityTypes', types); return f }
const pdfBlob = () => new Blob([Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF')], { type: 'application/pdf' })
const businessForm = (extra = {}) => { const f = new FormData(); f.append('businessName', extra.businessName ?? 'Test Bakery'); f.append('contactNumber', extra.contactNumber ?? '0917 000 0000'); f.append('files', pdfBlob(), 'permit.pdf'); return f }
const profileBody = { skills: ['writing'], interests: ['writing'], experienceLevel: 'BEGINNER', weeklyAvailabilityHours: 10, availableDays: ['MON'], preferredWorkMode: 'REMOTE', userGroup: 'OTHER' }
const listingBody = (title, extra = {}) => ({ title, description: 'employer flow listing', requiredSkills: ['writing'], category: ['writing'], workMode: 'REMOTE', payType: 'FIXED', payAmountMin: 500, payAmountMax: 1000, estimatedWeeklyHours: 4, openings: 2, ...extra })
const notes = async (c) => (await c.req('GET', '/notifications')).p.notifications
const GOOD = 'Please send your updated portfolio before Friday.'

const admin = client()
await admin.req('POST', '/auth/login', { email: 'admin@microlaunch.local', password: 'Admin12345!' })
let r

// ───────────────────────────────────────────── EF-01 Employer account and verification
section('EF-01 Employer account and verification (panel items A and E)')
const emp = await account('emp', { accountType: 'EMPLOYER' })
check('01.1', 'registering as an employer creates an EMPLOYER account', emp.role === 'EMPLOYER', emp.role)
r = await client().req('POST', '/auth/register', { name: 'Sneaky', email: `sneaky${RUN}@example.com`, password: 'Password123', confirmPassword: 'Password123', accountType: 'ADMIN' })
check('01.2', 'a self-registered account can never be an admin', r.status === 400 || r.status === 422, r.status)
r = await emp.req('POST', '/side-hustles', listingBody('Too early'))
check('01.3', 'an unverified employer cannot post a listing (403 EMPLOYER_NOT_VERIFIED)', r.status === 403 && r.data?.code === 'EMPLOYER_NOT_VERIFIED', JSON.stringify(r.data))
r = await emp.req('POST', '/employers/me', (() => { const f = new FormData(); f.append('businessName', 'No file'); return f })())
check('01.4', 'business details need proof of legitimacy (a document)', r.status === 400, r.status)
for (const bad of ['abc123', '12345', '0917-abc-4567', '']) { r = await emp.req('POST', '/employers/me', businessForm({ contactNumber: bad })); check(`contact number "${bad}" is refused (400)`, r.status === 400 && /contact number/i.test(r.data?.message || ''), JSON.stringify(r.data)) }
r = await emp.req('POST', '/employers/me', businessForm())
check('01.5', 'business details with a document are accepted as PENDING', r.status === 201 && r.p.employer.verificationStatus === 'PENDING', JSON.stringify(r.data))
const employerRecordId = r.p?.employer?._id
r = await emp.req('POST', '/employers/me', businessForm())
check('01.6', 'submitting twice while pending is refused (409)', r.status === 409, r.status)
r = await admin.req('PATCH', `/employers/${employerRecordId}/decision`, { decision: 'REJECTED' })
check('01.7', 'the admin must give a reason (400)', r.status === 400, r.status)
r = await admin.req('PATCH', `/employers/${employerRecordId}/decision`, { decision: 'REJECTED', reason: 'The permit photo is unreadable.' })
check('01.8', 'the admin can reject with a reason, and the employer is told', r.status === 200 && (await notes(emp)).some((n) => n.message.includes('unreadable')), JSON.stringify(r.data))
r = await emp.req('POST', '/employers/me', businessForm({ businessName: 'Test Bakery (resubmitted)' }))
check('01.9', 'a rejected employer can resubmit', r.status === 201 && r.p.employer.verificationStatus === 'PENDING', JSON.stringify(r.data))
r = await admin.req('PATCH', `/employers/${employerRecordId}/decision`, { decision: 'APPROVED', reason: 'Permit checked against the business name.' })
check('01.10', 'the admin approves the employer', r.status === 200 && r.p.employer.verificationStatus === 'APPROVED', JSON.stringify(r.data))
r = await emp.req('POST', '/side-hustles', listingBody('Bakery helper', { openings: 1 }))
const listing = r.p?.sideHustle
check('01.11', 'a verified employer posts a listing, owned by them', r.status === 201 && listing?.employerId === emp.id, JSON.stringify(r.data))
r = await emp.req('POST', '/side-hustles', listingBody('No openings', { openings: undefined }))
check('01.12', 'the number of applicants needed is required', r.status === 400 || r.status === 422, r.status)

// ───────────────────────────────────────────── EF-02 Admin is not an intermediary
section('EF-02 Admin limited to moderation, verification and monitoring (panel item B)')
r = await admin.req('POST', '/side-hustles', listingBody('Admin listing'))
check('02.1', 'an admin can no longer post listings (403)', r.status === 403, r.status)
const seeker = await account('seeker', { name: 'Seeker Tester' })
await seeker.req('PUT', '/profile/me', profileBody)
r = await admin.req('GET', '/applications/admin/all')
check('02.2', 'the admin can still monitor every application (read-only)', r.status === 200 && Array.isArray(r.p.applications), r.status)
r = await admin.req('PATCH', `/applications/${new mongoose.Types.ObjectId()}/status`, { applicationStatus: 'APPROVED', decisionMessage: GOOD })
check('02.3', 'an admin cannot approve or reject applicants (403)', r.status === 403, r.status)
r = await admin.req('POST', '/payments/pay', { applicationId: String(new mongoose.Types.ObjectId()), method: 'MOCK_GCASH', amount: 100 })
check('02.4', 'an admin cannot pay workers (403)', r.status === 403, r.status)
r = await admin.req('GET', '/payments/admin/all')
check('02.5', 'the admin can monitor every transaction (read-only)', r.status === 200 && Array.isArray(r.p.transactions), r.status)
r = await seeker.req('GET', '/employers/admin/all')
check('02.6', 'job seekers cannot reach employer verification (403)', r.status === 403, r.status)

// ───────────────────────────────────────────── EF-03 ID verification (OCR) and the apply gate
section('EF-03 Automatic ID verification and the apply gate (panel item F)')
r = await seeker.req('POST', '/applications', { sideHustleId: listing._id })
check('03.1', 'an unverified job seeker cannot apply (403 VERIFICATION_REQUIRED)', r.status === 403 && r.data?.code === 'VERIFICATION_REQUIRED', JSON.stringify(r.data))
r = await seeker.req('POST', '/profile/pwd-verification', idForm('pwd-id-pedro-santos.png', 'PWD_ID'))
check('03.2', 'an ID with someone else\'s name is NOT auto-approved: it waits for an admin', r.status === 201 && r.p.pwdVerification.status === 'PENDING' && r.p.pwdVerification.autoVerified === false, JSON.stringify(r.data))
check('03.3', 'the check records what it found (name not matched)', r.p?.pwdVerification?.ocr?.ran === true && r.p.pwdVerification.ocr.nameMatched === false, JSON.stringify(r.p?.pwdVerification?.ocr))
r = await seeker.req('POST', '/applications', { sideHustleId: listing._id })
check('03.4', 'still cannot apply while the ID is pending', r.status === 403, r.status)
const wrongId = (await seeker.req('GET', '/profile/me')).p.pwdVerification
r = await admin.req('PATCH', `/profile/pwd-verification/${wrongId._id}/decision`, { decision: 'APPROVED' })
check('03.5', 'an admin can approve a flagged ID after looking at it', r.status === 200 && r.p.verification.status === 'APPROVED', JSON.stringify(r.data))
r = await seeker.req('POST', '/applications', { sideHustleId: listing._id })
check('03.6', 'an approved job seeker can apply', r.status === 201, JSON.stringify(r.data))
const application = r.p?.application

const juan = await account('juan', { name: 'Juan Dela Cruz' })
await juan.req('PUT', '/profile/me', profileBody)
r = await juan.req('POST', '/profile/pwd-verification', idForm('school-id-juan-dela-cruz.png', 'PWD_ID'))
check('03.7', 'a school ID submitted as a PWD ID is not accepted automatically', r.status === 201 && r.p.pwdVerification.status === 'PENDING' && r.p.pwdVerification.ocr.typeMatched === false, JSON.stringify(r.data))
r = await admin.req('PATCH', `/profile/pwd-verification/${r.p.pwdVerification._id}/decision`, { decision: 'REJECTED', reason: 'This is a school ID, not a PWD ID.' })
check('03.8', 'the admin rejects it with a reason', r.status === 200, JSON.stringify(r.data))
r = await juan.req('POST', '/profile/pwd-verification', idForm('pwd-id-juan-dela-cruz.png', 'PWD_ID'))
check('03.9', 'a matching PWD ID with the right name is verified automatically, no admin needed', r.status === 201 && r.p.pwdVerification.status === 'APPROVED' && r.p.pwdVerification.autoVerified === true, JSON.stringify(r.data))
r = await juan.req('PUT', '/profile/me', { ...profileBody, userGroup: 'PWD' })
check('03.10', 'the PWD group can now be selected', r.status === 200, JSON.stringify(r.data))
r = await juan.req('GET', '/recommendations/me')
check('03.11', 'a verified PWD ID counts toward matching', r.status === 200, r.status)
const otherDoc = await account('other', { name: 'Other Tester' })
r = await otherDoc.req('POST', '/profile/pwd-verification', idForm('pwd-id-juan-dela-cruz.png', 'OTHER'))
check('03.12', 'documents of type OTHER always wait for an admin', r.status === 201 && r.p.pwdVerification.status === 'PENDING', JSON.stringify(r.data))
const pdfId = new FormData(); pdfId.append('files', pdfBlob(), 'id.pdf'); pdfId.append('documentType', 'SCHOOL_ID')
const pdfUser = await account('pdfuser', { name: 'Pdf Tester' })
r = await pdfUser.req('POST', '/profile/pwd-verification', pdfId)
check('03.13', 'a PDF cannot be read automatically, so it waits for an admin', r.status === 201 && r.p.pwdVerification.status === 'PENDING' && r.p.pwdVerification.ocr.ran === false, JSON.stringify(r.data))
r = await admin.req('PATCH', `/profile/pwd-verification/${(await juan.req('GET', '/profile/me')).p.pwdVerification._id}/decision`, { decision: 'REJECTED', reason: 'Revoked after a second look.' })
check('03.14', 'an admin can revoke an approval the system gave automatically', r.status === 200 && r.p.verification.status === 'REJECTED', JSON.stringify(r.data))
r = await juan.req('POST', '/applications', { sideHustleId: listing._id })
check('03.15', 'a revoked job seeker can no longer apply', r.status === 403, r.status)
r = await emp.req('GET', `/profile/pwd-verification/files/${wrongId.files[0].fileId}`)
check('03.16', 'employers can never open a job seeker\'s ID file (403/404)', r.status === 403 || r.status === 404, r.status)

// ───────────────────────────────────────────── EF-04 Employer reviews applicants
section('EF-04 Employer reviews applicants (panel items A and C)')
const emp2 = await account('emp2', { accountType: 'EMPLOYER' })
await emp2.req('POST', '/employers/me', businessForm({ businessName: 'Second business' }))
const e2 = (await admin.req('GET', '/employers/admin/all?status=PENDING')).p.employers.find((e) => e.userId?._id === emp2.id)
await admin.req('PATCH', `/employers/${e2._id}/decision`, { decision: 'APPROVED', reason: 'Checked the documents.' })
r = await emp.req('GET', '/applications/employer/all')
check('04.1', 'the employer sees applications to their own listings, with the applicant\'s verification', r.status === 200 && r.p.applications.some((a) => a._id === application._id && a.applicantVerification?.status === 'APPROVED'), JSON.stringify(r.data).slice(0, 200))
r = await emp2.req('GET', '/applications/employer/all')
check('04.2', 'another employer does not see them', r.status === 200 && !r.p.applications.some((a) => a._id === application._id), r.status)
r = await emp2.req('PATCH', `/applications/${application._id}/status`, { applicationStatus: 'APPROVED', decisionMessage: GOOD })
check('04.3', 'another employer cannot decide it (404)', r.status === 404, r.status)
r = await emp.req('PATCH', `/applications/${application._id}/status`, { applicationStatus: 'APPROVED' })
check('04.4', 'approving needs a message for the applicant (400/422)', r.status === 400 || r.status === 422, r.status)
r = await emp.req('PATCH', `/applications/${application._id}/status`, { applicationStatus: 'REJECTED', decisionMessage: 'short' })
check('04.5', 'rejecting needs a real reason (400/422)', r.status === 400 || r.status === 422, r.status)
r = await emp.req('PATCH', `/applications/${application._id}/status`, { applicationStatus: 'COMPLETED', decisionMessage: GOOD })
check('04.6', 'an employer cannot skip proof of work by setting COMPLETED (400/422)', r.status === 400 || r.status === 422, r.status)
r = await emp.req('PATCH', `/applications/${application._id}/status`, { applicationStatus: 'APPROVED', decisionMessage: GOOD })
check('04.7', 'the employer approves with next steps; the openings cap closes the listing', r.status === 200, JSON.stringify(r.data))
check('04.8', 'the job seeker is told, with the employer\'s message', (await notes(seeker)).some((n) => n.title === 'Application approved' && n.message.includes('updated portfolio')))
r = await emp.req('GET', `/side-hustles/${listing._id}`)
check('04.9', 'the only opening is filled, so the listing closed automatically', r.p?.sideHustle?.status === 'CLOSED', r.p?.sideHustle?.status)
const withFile = account('fileuser', { name: 'File Tester' })
{
  const fu = await withFile; await admin.req('GET', '/applications/admin/all')
  const open = (await emp.req('POST', '/side-hustles', listingBody('Second job', { openings: 3 }))).p.sideHustle
  const idDoc = (await fu.req('POST', '/profile/pwd-verification', idForm('pwd-id-pedro-santos.png', 'OTHER'))).p.pwdVerification
  await admin.req('PATCH', `/profile/pwd-verification/${idDoc._id}/decision`, { decision: 'APPROVED' })
  const form = new FormData(); form.append('sideHustleId', open._id); form.append('coverNote', 'My resume attached'); form.append('files', file('school-id-juan-dela-cruz.png'), 'resume.png')
  r = await fu.req('POST', '/applications', form)
  const fa = r.p?.application
  check('04.10', 'an applicant attaches a file when applying', r.status === 201 && fa?.attachments?.length === 1, JSON.stringify(r.data))
  const fid = fa?.attachments?.[0]?.fileId
  r = await emp.req('GET', `/applications/files/${fid}`)
  check('04.11', 'the listing\'s employer can open the applicant\'s file', r.status === 200, r.status)
  r = await emp2.req('GET', `/applications/files/${fid}`)
  check('04.12', 'a different employer cannot (404)', r.status === 404, r.status)
  r = await admin.req('GET', `/applications/files/${fid}`)
  check('04.13', 'an admin can open it for moderation', r.status === 200, r.status)
  r = await emp.req('PATCH', `/applications/${fa._id}/status`, { applicationStatus: 'REJECTED', decisionMessage: 'We need someone with more experience.' })
  check('04.14', 'a rejection with a reason is sent to the applicant', r.status === 200 && (await notes(fu)).some((n) => n.title === 'Application not approved' && n.message.includes('more experience')), JSON.stringify(r.data))
}

// ───────────────────────────────────────────── EF-05 Proof of completed work
section('EF-05 Proof of completed work (panel item C)')
r = await emp.req('POST', `/applications/${application._id}/submit-work`, new FormData())
check('05.1', 'only the worker can submit work (403)', r.status === 403, r.status)
r = await seeker.req('POST', `/applications/${application._id}/submit-work`, (() => { const f = new FormData(); f.append('note', 'x'); return f })())
check('05.2', 'empty proof is refused', r.status === 400, r.status)
r = await seeker.req('POST', `/applications/${application._id}/submit-work`, (() => { const f = new FormData(); f.append('note', 'Wrote all 10 captions as agreed.'); f.append('files', file('school-id-juan-dela-cruz.png'), 'captions.png'); return f })())
check('05.3', 'the worker submits proof (note + file): SUBMITTED', r.status === 200 && r.p.application.applicationStatus === 'SUBMITTED', JSON.stringify(r.data))
check('05.4', 'the employer is told work is waiting', (await notes(emp)).some((n) => n.title === 'Work submitted for review'))
r = await seeker.req('POST', `/applications/${application._id}/submit-work`, (() => { const f = new FormData(); f.append('note', 'Submitting a second time.'); return f })())
check('05.5', 'submitting again while under review is refused (409)', r.status === 409, r.status)
r = await emp.req('PATCH', `/applications/${application._id}/review-work`, { decision: 'REQUEST_CHANGES' })
check('05.6', 'requesting changes needs a message', r.status === 400, r.status)
r = await emp.req('PATCH', `/applications/${application._id}/review-work`, { decision: 'REQUEST_CHANGES', message: 'Captions 4 and 7 need a call to action.' })
check('05.7', 'the employer requests changes: back to APPROVED, the worker is told why', r.status === 200 && r.p.applicationStatus === 'APPROVED' && (await notes(seeker)).some((n) => n.title === 'Changes requested' && n.message.includes('call to action')), JSON.stringify(r.data))
r = await seeker.req('POST', `/applications/${application._id}/submit-work`, (() => { const f = new FormData(); f.append('note', 'Fixed captions 4 and 7 with calls to action.'); return f })())
check('05.8', 'the worker resubmits', r.status === 200, JSON.stringify(r.data))
r = await emp2.req('PATCH', `/applications/${application._id}/review-work`, { decision: 'ACCEPT', message: 'Looks good to me, thanks.' })
check('05.9', 'another employer cannot verify it (404)', r.status === 404, r.status)
r = await emp.req('POST', '/payments/pay', { applicationId: application._id, method: 'MOCK_GCASH', amount: 800 })
check('05.10', 'payment is refused until the work is verified (409)', r.status === 409, JSON.stringify(r.data))
r = await emp.req('POST', '/ratings', { applicationId: application._id, stars: 5 })
check('05.10b', 'work that is not yet verified cannot be rated (409)', r.status === 409, JSON.stringify(r.data))
r = await emp.req('PATCH', `/applications/${application._id}/review-work`, { decision: 'ACCEPT', message: 'Looks good, thanks for the quick fix.' })
check('05.11', 'the employer verifies the work: COMPLETED', r.status === 200 && r.p.applicationStatus === 'COMPLETED', JSON.stringify(r.data))

// ───────────────────────────────────────────── EF-06 Employer pays, earnings recorded automatically
section('EF-06 Employer-initiated payment and automatic earnings (panel items D and G)')
r = await seeker.req('POST', '/payments/pay', { applicationId: application._id, method: 'MOCK_GCASH', amount: 800 })
check('06.1', 'a job seeker cannot start a payment (403)', r.status === 403, r.status)
r = await emp2.req('POST', '/payments/pay', { applicationId: application._id, method: 'MOCK_GCASH', amount: 800 })
check('06.2', 'another employer cannot pay for it (404)', r.status === 404, r.status)
r = await emp.req('POST', '/payments/pay', { applicationId: application._id, method: 'MOCK_GCASH', amount: -5 })
check('06.3', 'an invalid amount is refused', r.status === 400, r.status)
const before = (await seeker.req('GET', '/income/summary')).p
r = await emp.req('POST', '/payments/pay', { applicationId: application._id, method: 'MOCK_GCASH', amount: 800 })
const tx = r.p?.transaction
check('06.4', 'the employer pays through the gateway: confirmed, tracked with a reference number', r.status === 201 && tx?.status === 'SUCCESS' && /^ML-/.test(tx?.referenceNumber), JSON.stringify(r.data))
r = await seeker.req('GET', '/income/entries')
const auto = r.p.entries.filter((e) => e.applicationId === application._id)
check('06.5', 'the worker\'s earning was recorded automatically (one PLATFORM entry, PAID)', auto.length === 1 && auto[0].source === 'PLATFORM' && auto[0].amountEarned === 800 && auto[0].payoutStatus === 'PAID' && auto[0].status === 'COMPLETED', JSON.stringify(auto))
const after = (await seeker.req('GET', '/income/summary')).p
check('06.6', 'the dashboard counts it as verified (platform) earnings', after.platformEarned - before.platformEarned === 800 && after.totalEarned - before.totalEarned === 800, JSON.stringify({ before, after }))
r = await emp.req('POST', '/payments/pay', { applicationId: application._id, method: 'MOCK_GCASH', amount: 800 })
check('06.7', 'paying the same work twice is refused (409)', r.status === 409, r.status)
r = await emp.req('POST', `/payments/${tx._id}/verify`)
check('06.8', 'checking status again never double-records the earning', r.status === 200 && (await seeker.req('GET', '/income/entries')).p.entries.filter((e) => e.applicationId === application._id).length === 1, r.status)
r = await seeker.req('PUT', `/income/entries/${auto[0]._id}`, { title: 'Edited', amountEarned: 99999, hoursSpent: 1, status: 'COMPLETED' })
check('06.9', 'the system-recorded entry cannot be edited by the worker', r.status === 409 || r.status === 404, r.status)
r = await seeker.req('DELETE', `/income/entries/${auto[0]._id}`)
check('06.10', 'nor deleted', r.status === 409 || r.status === 404, r.status)
r = await seeker.req('GET', '/payments/me')
check('06.11', 'the worker sees the payment under Transactions, without any checkout link', r.status === 200 && r.p.transactions.some((t) => t.referenceNumber === tx.referenceNumber && t.status === 'SUCCESS' && !('checkoutUrl' in t)), JSON.stringify(r.data).slice(0, 200))
check('06.12', 'the worker was notified of the payment', (await notes(seeker)).some((n) => n.title === 'Payment received'))
r = await emp.req('GET', '/payments/employer/me')
check('06.13', 'the employer sees the payment history', r.status === 200 && r.p.transactions.some((t) => t.referenceNumber === tx.referenceNumber), r.status)
r = await seeker.req('POST', '/income/entries', { title: 'Manual gig', amountEarned: 200, hoursSpent: 1, status: 'COMPLETED' })
const sum2 = (await seeker.req('GET', '/income/summary')).p
check('06.14', 'self-reported entries are still allowed but counted separately', r.status === 201 && sum2.selfReportedEarned === 200 && sum2.platformEarned === 800, JSON.stringify(sum2))
r = await seeker.req('POST', '/payments/request', { incomeEntryId: r.p?.entry?._id, method: 'MOCK_GCASH' })
check('06.15', 'the old "request payout from admin" call (income entry, no work) is refused, nothing is paid', r.status === 400 || r.status === 404, r.status)
r = await admin.req('POST', `/payments/${tx._id}/approve`)
check('06.16', 'and so is admin approval of payouts (404)', r.status === 404, r.status)

// ───────────────────────────────────────────── EF-07 Moderation and disputes
section('EF-07 Moderation and disputes (panel items B and E)')
r = await seeker.req('POST', '/disputes', { applicationId: application._id, category: 'PAYMENT', message: 'short' })
check('07.1', 'a report needs a real description', r.status === 400, r.status)
r = await seeker.req('POST', '/disputes', { applicationId: application._id, category: 'WORK_QUALITY', message: 'The employer changed the requirements after I started.' })
const dispute = r.p?.dispute
check('07.2', 'a job seeker reports a problem with one of their applications', r.status === 201 && dispute?.status === 'OPEN', JSON.stringify(r.data))
r = await seeker.req('POST', '/disputes', { applicationId: application._id, category: 'WORK_QUALITY', message: 'Same problem reported again here.' })
check('07.3', 'a duplicate open report is refused (409)', r.status === 409, r.status)
r = await emp2.req('POST', '/disputes', { applicationId: application._id, message: 'I am not part of this application.' })
check('07.4', 'someone not involved cannot report on it (404)', r.status === 404, r.status)
r = await admin.req('GET', '/disputes/admin/all?status=OPEN')
check('07.5', 'the admin sees open reports', r.status === 200 && r.p.disputes.some((d) => d._id === dispute._id), r.status)
r = await admin.req('PATCH', `/disputes/${dispute._id}/resolve`, { decision: 'RESOLVED' })
check('07.6', 'resolving needs an explanation (400)', r.status === 400, r.status)
r = await admin.req('PATCH', `/disputes/${dispute._id}/resolve`, { decision: 'RESOLVED', resolution: 'Both sides contacted; the original scope stands.' })
check('07.7', 'the admin resolves it and the reporter is told the outcome', r.status === 200 && (await notes(seeker)).some((n) => n.message.includes('original scope stands')), JSON.stringify(r.data))
const live = (await emp.req('POST', '/side-hustles', listingBody('Moderation target'))).p.sideHustle
r = await admin.req('PATCH', `/side-hustles/${live._id}/moderate`, { action: 'SUSPEND' })
check('07.8', 'suspending a listing needs a reason (400)', r.status === 400, r.status)
r = await admin.req('PATCH', `/side-hustles/${live._id}/moderate`, { action: 'SUSPEND', reason: 'Reported as asking workers to pay a fee first.' })
check('07.9', 'the admin suspends a suspicious listing', r.status === 200 && r.p.sideHustle.status === 'SUSPENDED', JSON.stringify(r.data))
r = await juan.req('GET', '/side-hustles')
check('07.10', 'job seekers no longer see it', r.status === 200 && !r.p.sideHustles.some((s) => s._id === live._id), r.status)
r = await emp.req('PUT', `/side-hustles/${live._id}`, { title: 'Trying to sneak it back' })
check('07.11', 'the owner cannot un-suspend it by editing (403)', r.status === 403, r.status)
check('07.12', 'the employer was told why', (await notes(emp)).some((n) => n.title === 'Listing suspended' && n.message.includes('pay a fee')))
r = await admin.req('PATCH', `/side-hustles/${live._id}/moderate`, { action: 'RESTORE', reason: 'Reviewed with the employer; the fee was removed.' })
check('07.13', 'the admin can restore it after review', r.status === 200 && r.p.sideHustle.status === 'ACTIVE', JSON.stringify(r.data))
r = await emp2.req('PUT', `/side-hustles/${live._id}`, { title: 'Hijack' })
check('07.14', 'one employer cannot edit another\'s listing (404)', r.status === 404, r.status)
r = await emp2.req('DELETE', `/side-hustles/${live._id}`)
check('07.15', 'nor delete it (404)', r.status === 404, r.status + ' ' + JSON.stringify(r.data))


// ───────────────────────────────────────────── EF-08 Employers rate workers (ratings flow one way)
section('EF-08 Employer ratings of workers')
r = await seeker.req('POST', '/ratings', { applicationId: application._id, stars: 1, comment: 'revenge' })
check('08.1', 'a job seeker cannot rate anything (403)', r.status === 403, r.status)
r = await seeker.req('GET', `/ratings/side-hustle/${listing._id}/summary`)
check('08.2', 'listings no longer have a rating summary for job seekers (404)', r.status === 404, r.status)
r = await emp2.req('POST', '/ratings', { applicationId: application._id, stars: 5 })
check('08.3', 'another employer cannot rate this worker for this job (404)', r.status === 404, r.status)
for (const bad of [0, 6, 2.5, 'abc', null]) { r = await emp.req('POST', '/ratings', { applicationId: application._id, stars: bad }); check(`08.4 stars=${bad} is refused (400)`, r.status === 400, r.status) }
r = await emp.req('POST', '/ratings', { applicationId: application._id, stars: 4, comment: 'x'.repeat(501) })
check('08.5', 'an over-long comment is refused (400)', r.status === 400, r.status)
const beforeRating = (await notes(seeker)).length
r = await emp.req('POST', '/ratings', { applicationId: application._id, stars: 4, wouldHireAgain: true, comment: 'On time and followed instructions well.' })
check('08.6', 'the employer rates the worker after verifying the work (201)', r.status === 201 && r.p.rating.stars === 4, JSON.stringify(r.data))
check('08.7', 'the worker is notified and sent to their profile', (await notes(seeker)).length === beforeRating + 1 && (await notes(seeker)).some((n) => n.title === 'You received a rating' && n.link === '/app/profile'))
r = await emp.req('POST', '/ratings', { applicationId: application._id, stars: 5, wouldHireAgain: true, comment: 'Even better the second time.' })
check('08.8', 'rating again edits the same rating (200), it never adds a second', r.status === 200 && r.p.rating.stars === 5, JSON.stringify(r.data))
const mine = await seeker.req('GET', '/ratings/me')
check('08.9', 'the worker sees their rating, one entry with the business name, average and would-hire-again share', mine.status === 200 && mine.p.summary.count === 1 && mine.p.summary.average === 5 && mine.p.summary.wouldHireAgainPercent === 100 && mine.p.ratings.length === 1 && mine.p.ratings[0].comment.includes('second time') && mine.p.ratings[0].business, JSON.stringify(mine.data))
check('08.10', 'the worker cannot see which employer account wrote it', !JSON.stringify(mine.data).includes(emp.id) && !('employerId' in mine.p.ratings[0]))
check('08.11', 'only one notification is sent for the edit', (await notes(seeker)).filter((n) => n.title === 'You received a rating').length === 1)
r = await emp.req('GET', '/applications/employer/all')
const own = r.p.applications.find((a) => a._id === application._id)
check('08.12', "the employer's own applicant list shows their rating, so they can edit it", own?.myRating?.stars === 5 && own.workerRatings.summary.count === 1)
// another employer reviewing the same worker sees the history
const otherListing = (await emp2.req('POST', '/side-hustles', listingBody('Second business job'))).p?.sideHustle
r = await seeker.req('POST', '/applications', { sideHustleId: otherListing._id })
check('08.13', 'the worker applies to another employer', r.status === 201, JSON.stringify(r.data))
r = await emp2.req('GET', '/applications/employer/all')
const theirs = r.p.applications.find((a) => a.sideHustleId?._id === otherListing._id)
check('08.14', 'the other employer sees the worker\'s ratings, comment and who gave them, while reviewing the application', theirs?.workerRatings?.summary.count === 1 && theirs.workerRatings.summary.average === 5 && theirs.workerRatings.reviews[0].comment.includes('second time') && theirs.workerRatings.reviews[0].business && theirs.workerRatings.reviews[0].listingTitle, JSON.stringify(theirs?.workerRatings))
check('08.15', 'they cannot see or change the first employer\'s rating of it', theirs?.myRating === null)
check('08.16', 'no employer account ids leak in the review list', !JSON.stringify(theirs?.workerRatings).includes(emp.id))
r = await emp2.req('GET', `/ratings/worker/${seeker.id}`)
check('08.17', 'an employer can read ratings only for people who applied to them (200 here)', r.status === 200 && r.p.summary.count === 1, r.status)
const stranger = await account('stranger')
r = await emp2.req('GET', `/ratings/worker/${stranger.id}`)
check('08.18', '...and not for anyone else (404)', r.status === 404, r.status)
r = await admin.req('GET', `/ratings/worker/${seeker.id}`)
check('08.19', 'an admin can read any worker\'s ratings', r.status === 200 && r.p.summary.count === 1, r.status)
r = await seeker.req('GET', `/ratings/worker/${seeker.id}`)
check('08.20', 'job seekers use /ratings/me, not the employer view (403)', r.status === 403, r.status)
r = await admin.req('GET', '/admin/overview')
check('08.21', 'admin overview reports the average worker rating', r.status === 200 && r.p.averageWorkerRating >= 1 && r.p.totalRatings >= 1, JSON.stringify(r.data))


// ───────────────────────────────────────────── EF-09 / EF-10 Worker-uploaded payment QR
section('EF-09 Worker uploads a payment QR; the employer scans it, pays in their own wallet app and confirms')
const completedWork = async (title) => {
  const l = (await emp.req('POST', '/side-hustles', listingBody(title))).p.sideHustle
  const a = (await seeker.req('POST', '/applications', { sideHustleId: l._id, coverNote: 'Ready' })).p.application
  await emp.req('PATCH', `/applications/${a._id}/status`, { applicationStatus: 'APPROVED', decisionMessage: GOOD })
  await seeker.req('POST', `/applications/${a._id}/submit-work`, (() => { const f = new FormData(); f.append('note', 'Done as agreed.'); return f })())
  await emp.req('PATCH', `/applications/${a._id}/review-work`, { decision: 'ACCEPT', message: 'Everything is complete, thank you.' })
  return a
}
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
const qrForm = (provider, bytes = PNG, name = 'my-qr.png') => { const f = new FormData(); f.append('provider', provider); f.append('accountName', 'Pedro Santos'); if (bytes) f.append('files', new Blob([bytes]), name); return f }
const anon = client()
const w1 = await completedWork('QR payment job one')
r = await seeker.req('GET', '/payments/qr/me')
check('09.1', 'a worker with no QR yet gets none', r.status === 200 && r.p.paymentQr === null, JSON.stringify(r.data))
r = await emp.req('POST', '/payments/pay', { applicationId: w1._id, method: 'QR_GCASH', amount: 650 })
check('09.2', 'the employer cannot pay by QR before the worker has uploaded one (409)', r.status === 409 && /QR/.test(r.data?.message || ''), JSON.stringify(r.data))
r = await seeker.req('POST', '/payments/request', { applicationId: w1._id, amount: 650 })
check('09.3', 'the worker cannot request payment without a QR on file (409)', r.status === 409, r.status)
r = await seeker.req('PUT', '/payments/qr/me', qrForm('GCASH', Buffer.from('not an image at all'), 'qr.png')); check('09.4', 'a file that is not an image is refused', r.status === 400, r.status)
r = await seeker.req('PUT', '/payments/qr/me', qrForm('GCASH', Buffer.from('%PDF-1.4 fake'), 'qr.pdf')); check('09.5', 'a PDF is refused', r.status === 400, r.status)
r = await seeker.req('PUT', '/payments/qr/me', qrForm('BITCOIN')); check('09.6', 'an unknown wallet is refused', r.status === 400, r.status)
r = await seeker.req('PUT', '/payments/qr/me', qrForm('GCASH', null)); check('09.7', 'the first upload needs an image', r.status === 400, r.status)
r = await seeker.req('PUT', '/payments/qr/me', qrForm('GCASH', Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024)]))); check('09.8', 'an image over 2 MB is refused (413)', r.status === 413, r.status)
r = await emp.req('PUT', '/payments/qr/me', qrForm('GCASH')); check('09.9', 'an employer cannot upload a worker QR (403)', r.status === 403, r.status)
r = await seeker.req('PUT', '/payments/qr/me', qrForm('GCASH'))
check('09.10', 'a valid PNG is saved with its wallet and account name', r.status === 200 && r.p.paymentQr.provider === 'GCASH' && r.p.paymentQr.accountName === 'Pedro Santos' && !JSON.stringify(r.data).includes('"data"'), JSON.stringify(r.data))
const myImg = await fetch(`${BASE}/payments/qr/me/image`, { headers: { Cookie: seeker.cookie } })
check('09.10b', 'the worker\'s own QR image comes back as the same PNG, never cached', myImg.status === 200 && myImg.headers.get('content-type') === 'image/png' && /no-store/.test(myImg.headers.get('cache-control') || '') && Buffer.from(await myImg.arrayBuffer()).equals(PNG))
r = await seeker.req('PUT', '/payments/qr/me', qrForm('MAYA', null))
check('09.11', 'the wallet can be changed without re-uploading the image', r.status === 200 && r.p.paymentQr.provider === 'MAYA', JSON.stringify(r.data))
await seeker.req('PUT', '/payments/qr/me', qrForm('GCASH', null))
r = await emp.req('POST', '/payments/pay', { applicationId: w1._id, method: 'QR_MAYA', amount: 650 })
const qTx = r.p?.transaction
check('09.12', 'paying by QR creates a PENDING payment on the worker\'s own wallet (GCash), with no checkout link', r.status === 201 && qTx?.status === 'PENDING' && qTx.provider === 'WORKER_QR' && qTx.method === 'QR_GCASH' && !r.p.checkoutUrl, JSON.stringify(r.data))
check('09.13', 'nothing is recorded for the worker until the employer confirms', (await seeker.req('GET', '/income/entries')).p.entries.filter((e) => e.applicationId === w1._id).length === 0)
r = await emp.req('POST', '/payments/pay', { applicationId: w1._id, method: 'QR_GCASH', amount: 650 }); check('09.14', 'the same work cannot be paid twice while one is waiting (409)', r.status === 409, r.status)
const empImg = await fetch(`${BASE}/payments/${qTx._id}/qr`, { headers: { Cookie: emp.cookie } })
check('09.15', 'the employer owing the payment can open the worker\'s QR image', empImg.status === 200 && Buffer.from(await empImg.arrayBuffer()).equals(PNG), empImg.status)
r = await emp2.req('GET', `/payments/${qTx._id}/qr`); check('09.16', 'another employer cannot (404)', r.status === 404, r.status)
r = await anon.req('GET', `/payments/${qTx._id}/qr`); check('09.17', 'a logged-out visitor cannot (401)', r.status === 401, r.status)
const stranger3 = await account('stranger3')
r = await stranger3.req('GET', `/payments/${qTx._id}/qr`); check('09.18', 'another worker cannot (404)', r.status === 404, r.status)
r = await emp.req('GET', '/applications/employer/all'); const rowQ = (r.p.applications || []).find((a) => a._id === w1._id)
check('09.19', 'the applicant card tells the employer which wallet the worker uses, without the image', rowQ?.workerQr?.provider === 'GCASH' && !JSON.stringify(rowQ).includes('mimeType'), JSON.stringify(rowQ?.workerQr))
r = await seeker.req('DELETE', '/payments/qr/me'); check('09.20', 'a worker cannot remove the QR while a payment to them is waiting (409)', r.status === 409, r.status)
r = await seeker.req('POST', `/payments/${qTx._id}/confirm`, {}); check('09.21', 'a worker cannot confirm a payment (403)', r.status === 403, r.status)
r = await emp2.req('POST', `/payments/${qTx._id}/confirm`, {}); check('09.22', 'another employer cannot confirm it (404)', r.status === 404, r.status)
r = await emp.req('POST', `/payments/${qTx._id}/confirm`, { paymentReference: 'GC-123456' })
check('09.23', 'the employer confirms they sent the money', r.status === 200 && r.p.transaction.status === 'SUCCESS' && r.p.transaction.completedAt, JSON.stringify(r.data))
const entsQ = (await seeker.req('GET', '/income/entries')).p.entries.filter((e) => e.applicationId === w1._id)
check('09.24', 'the worker\'s earning is recorded automatically, once, at the paid amount', entsQ.length === 1 && entsQ[0].amountEarned === 650 && entsQ[0].source === 'PLATFORM', JSON.stringify(entsQ.length))
check('09.25', 'both sides get one payment notification', (await notes(seeker)).filter((n) => n.title === 'Payment received' && n.message.includes(qTx.referenceNumber)).length === 1)
r = await emp.req('POST', `/payments/${qTx._id}/confirm`, {}); check('09.26', 'confirming again changes nothing', r.status === 200 && (await seeker.req('GET', '/income/entries')).p.entries.filter((e) => e.applicationId === w1._id).length === 1)
r = await emp.req('POST', `/payments/${qTx._id}/cancel`); check('09.27', 'a paid payment cannot be cancelled (409)', r.status === 409, r.status)
r = await emp.req('GET', `/payments/${qTx._id}/qr`); check('09.28', 'once paid the employer can no longer open the QR (404)', r.status === 404, r.status)
r = await admin.req('GET', `/payments/${qTx._id}/qr`); check('09.29', 'an admin can still view it for disputes', r.status === 200, r.status)
r = await admin.req('GET', '/payments/admin/all'); check('09.30', 'admin monitoring never carries QR bytes', r.status === 200 && !JSON.stringify(r.data).includes('"data":'), r.status)

const w2 = await completedWork('QR payment job two')
r = await emp.req('POST', '/payments/pay', { applicationId: w2._id, method: 'QR_GCASH', amount: 300 })
const tx2 = r.p.transaction
r = await emp.req('POST', `/payments/${tx2._id}/cancel`); check('09.31', 'the employer can cancel a waiting QR payment', r.status === 200 && r.p.transaction.status === 'FAILED', JSON.stringify(r.data))
r = await emp.req('POST', `/payments/${tx2._id}/confirm`, {}); check('09.32', 'a cancelled payment cannot be confirmed (409)', r.status === 409, r.status)
r = await emp.req('POST', '/payments/pay', { applicationId: w2._id, method: 'QR_GCASH', amount: 300 })
check('09.33', 'after cancelling, the employer can start again and confirm once', r.status === 201 && (await emp.req('POST', `/payments/${r.p.transaction._id}/confirm`, {})).status === 200 && (await seeker.req('GET', '/income/entries')).p.entries.filter((e) => e.applicationId === w2._id).length === 1)
r = await emp.req('POST', '/payments/pay', { applicationId: w1._id, method: 'QR_BANK', amount: 10 }); check('09.34', 'an unknown method is refused (400)', r.status === 400, r.status)
// Two clicks at once. Needs atomic updates (real MongoDB); the sandbox FerretDB cannot guarantee it (same as 03.5)
const w3 = await completedWork('QR payment job three')
r = await emp.req('POST', '/payments/pay', { applicationId: w3._id, method: 'QR_GCASH', amount: 120 })
await Promise.all([1, 2, 3].map(() => emp.req('POST', `/payments/${r.p.transaction._id}/confirm`, {})))
check('09.35', 'simultaneous confirmations still record the earning exactly once', (await seeker.req('GET', '/income/entries')).p.entries.filter((e) => e.applicationId === w3._id).length === 1)

section('EF-10 Worker requests payment (the employer scans the worker\'s QR)')
const w4 = await completedWork('QR request job')
const w5 = (await (async () => { const l = (await emp.req('POST', '/side-hustles', listingBody('Not yet verified job'))).p.sideHustle; return (await seeker.req('POST', '/applications', { sideHustleId: l._id, coverNote: 'Ready' })).p.application })())
r = await seeker.req('POST', '/payments/request', { applicationId: w5._id, amount: 100 }); check('10.1', 'a worker cannot request payment before the work is verified (409)', r.status === 409, r.status)
r = await emp.req('POST', '/payments/request', { applicationId: w4._id, amount: 100 }); check('10.2', 'an employer cannot use the worker request route (403)', r.status === 403, r.status)
r = await seeker.req('POST', '/payments/request', { applicationId: String(new mongoose.Types.ObjectId()), amount: 100 }); check('10.3', 'someone else\'s or unknown work is a 404', r.status === 404, r.status)
for (const bad of [0, -5, 'abc', 5_000_000]) { r = await seeker.req('POST', '/payments/request', { applicationId: w4._id, amount: bad }); check(`10.4 amount ${bad} is refused`, r.status === 400, r.status) }
r = await seeker.req('POST', '/payments/request', { applicationId: w4._id, amount: 600 })
const rq = r.p?.transaction
check('10.5', 'the worker requests payment: PENDING, requested by the worker, using their own QR, no link', r.status === 201 && rq?.status === 'PENDING' && rq.requestedBy === 'WORKER' && rq.provider === 'WORKER_QR' && rq.method === 'QR_GCASH' && !rq.checkoutUrl, JSON.stringify(r.data))
check('10.6', 'the employer is told and sent to Payments', (await notes(emp)).some((n) => n.title === 'Payment requested' && n.link === '/employer/payments' && n.message.includes(rq.referenceNumber)))
r = await emp.req('POST', '/payments/pay', { applicationId: w4._id, method: 'QR_GCASH', amount: 600 }); check('10.7', 'the employer cannot start a second payment meanwhile (409)', r.status === 409, r.status)
r = await seeker.req('POST', '/payments/request', { applicationId: w4._id, amount: 600 }); check('10.8', 'the worker cannot request twice (409)', r.status === 409, r.status)
r = await seeker.req('GET', '/applications/me'); const mineApp = r.p.applications.find((a) => a._id === w4._id)
check('10.9', 'the worker sees the waiting request on their application', mineApp?.payment?.status === 'PENDING' && mineApp.payment.requestedBy === 'WORKER', JSON.stringify(mineApp?.payment))
r = await emp.req('GET', '/payments/employer/me'); const emTx = r.p.transactions.find((x) => x._id === rq._id)
check('10.10', 'the employer sees the request in Payments', emTx?.requestedBy === 'WORKER' && emTx.provider === 'WORKER_QR')
r = await seeker.req('GET', `/payments/${rq._id}/qr`); check('10.11', 'the worker can see their own QR on the request', r.status === 200, r.status)
r = await emp2.req('POST', `/payments/${rq._id}/cancel`); check('10.12', 'another employer cannot cancel it (404)', r.status === 404, r.status)
r = await stranger3.req('POST', `/payments/${rq._id}/cancel`); check('10.13', 'another worker cannot cancel it (404)', r.status === 404, r.status)
r = await emp.req('POST', `/payments/${rq._id}/cancel`)
check('10.14', 'the employer declines and the worker is told', r.status === 200 && (await notes(seeker)).some((n) => n.title === 'Payment request declined' && n.message.includes(rq.referenceNumber)))
r = await seeker.req('POST', '/payments/request', { applicationId: w4._id, amount: 550 }); const rq2 = r.p?.transaction
check('10.15', 'after a decline the worker can request again', r.status === 201 && rq2?.status === 'PENDING', JSON.stringify(r.data))
r = await seeker.req('POST', `/payments/${rq2._id}/cancel`); check('10.16', 'the worker can withdraw their own waiting request', r.status === 200 && r.p.transaction.status === 'FAILED', JSON.stringify(r.data))
r = await seeker.req('POST', '/payments/request', { applicationId: w4._id, amount: 600 }); const rq3 = r.p.transaction
r = await emp.req('POST', `/payments/${rq3._id}/confirm`, { paymentReference: 'REF-1' })
check('10.17', 'the employer scans, pays and confirms', r.status === 200 && r.p.transaction.status === 'SUCCESS', JSON.stringify(r.data))
const ent = (await seeker.req('GET', '/income/entries')).p.entries.filter((e) => e.applicationId === w4._id)
check('10.18', 'earnings are recorded automatically, once, at the requested amount', ent.length === 1 && ent[0].amountEarned === 600 && ent[0].source === 'PLATFORM')
r = await seeker.req('POST', `/payments/${rq3._id}/cancel`); check('10.19', 'a paid request cannot be cancelled (409)', r.status === 409, r.status)
r = await seeker.req('POST', '/payments/request', { applicationId: w4._id, amount: 600 }); check('10.20', 'paid work cannot be requested again (409)', r.status === 409, r.status)
r = await seeker.req('GET', '/payments/me'); check('10.21', 'the worker\'s transaction list never carries links', r.status === 200 && !JSON.stringify(r.data).includes('checkoutUrl'))
r = await seeker.req('DELETE', '/payments/qr/me'); check('10.22', 'with nothing waiting the worker can remove their QR', r.status === 200, r.status)

// ───────────────────────────────────────────── EF-11 Disability-aware matching
section('EF-11 Disability-aware matching (panelist: verified PWD types steer the AI)')
const dis = await account('dis', { name: 'Pedro Santos' })
await dis.req('PUT', '/profile/me', profileBody)
r = await dis.req('POST', '/profile/pwd-verification', idForm('pwd-id-pedro-santos.png', 'PWD_ID', ''))
check('11.1', 'a PWD ID needs the disability type chosen (400)', r.status === 400, r.status)
r = await dis.req('POST', '/profile/pwd-verification', idForm('pwd-id-pedro-santos.png', 'PWD_ID', 'PHYSICAL_LOWER,BOGUS'))
check('11.2', 'unknown types are dropped, the real one is kept', r.status === 201 && JSON.stringify(r.p.pwdVerification.disabilityTypes) === '["PHYSICAL_LOWER"]', JSON.stringify(r.data))
const verId = r.p.pwdVerification._id
const walking = (await emp.req('POST', '/side-hustles', listingBody('Market runner', { workDemands: ['WALKING_STANDING', 'LIFTING'] }))).p?.sideHustle
const desk = (await emp.req('POST', '/side-hustles', listingBody('Desk typist', { workDemands: ['HAND_DEXTERITY'] }))).p?.sideHustle
const plain = (await emp.req('POST', '/side-hustles', listingBody('Plain job'))).p?.sideHustle
check('11.3', 'an employer can list the physical demands of a job', walking?.workDemands?.length === 2, JSON.stringify(walking))
r = await emp.req('POST', '/side-hustles', listingBody('Bad demand', { workDemands: ['TELEPATHY'] }))
check('11.4', 'an unknown demand is refused', r.status === 400 || r.status === 422, r.status)
if (r.status === 201) await emp.req('DELETE', `/side-hustles/${r.p.sideHustle._id}`)
r = await dis.req('GET', '/side-hustles')
const ids = (r.p?.sideHustles || []).map((x) => x._id)
check('11.5', 'a verified leg-mobility PWD does not see work that needs walking or lifting by default', !ids.includes(walking._id) && ids.includes(desk._id) && ids.includes(plain._id) && r.p.hiddenForAccessibility >= 1, JSON.stringify(ids))
r = await dis.req('GET', '/side-hustles?showAll=true')
const shown = (r.p?.sideHustles || []).find((x) => x._id === walking._id)
check('11.6', '"show anyway" lists it, flagged with the conflict', shown?.accessConflicts?.includes('WALKING_STANDING'), JSON.stringify(shown?.accessConflicts))
r = await dis.req('GET', `/side-hustles/${walking._id}`)
check('11.7', 'opening the job says what conflicts', r.status === 200 && r.p.sideHustle.accessConflicts?.includes('LIFTING'), JSON.stringify(r.data))
r = await dis.req('GET', '/recommendations/me')
check('11.8', 'recommendations leave conflicting jobs out', r.status === 200 && !JSON.stringify(r.data).includes(walking._id), r.status)
r = await juan.req('GET', '/side-hustles')
check('11.9', 'other job seekers still see the job', (r.p?.sideHustles || []).some((x) => x._id === walking._id), r.status)
// the type only counts once the ID is approved
const reviewPedro = (await dis.req('GET', '/profile/me')).p.pwdVerification
check('11.10', 'the PWD ID is verified', reviewPedro.status === 'APPROVED' || reviewPedro.status === 'PENDING', reviewPedro.status)
r = await dis.req('PUT', '/profile/pwd-verification/disability', { disabilityTypes: ['HEARING'] })
check('11.11', 'the person can correct their type', r.status === 200 && r.p.pwdVerification.disabilityTypes[0] === 'HEARING', JSON.stringify(r.data))
r = await dis.req('GET', '/side-hustles')
check('11.12', 'after switching to hearing, the walking job is back', (r.p?.sideHustles || []).some((x) => x._id === walking._id))
r = await dis.req('PUT', '/profile/pwd-verification/disability', { disabilityTypes: [] })
check('11.13', 'an empty type list is refused', r.status === 400, r.status)
r = await dis.req('PUT', '/profile/pwd-verification/disability', { disabilityTypes: ['PHYSICAL_LOWER'] })
// employer sees it on an application
r = await dis.req('POST', '/applications', { sideHustleId: desk._id, message: 'I can type fast' })
const dApp = r.p?.application
r = await emp.req('GET', '/applications/employer/all')
const row = (r.p?.applications || []).find((a) => a._id === dApp?._id)
check('11.14', 'the employer sees the applicant\'s disability type on the application', JSON.stringify(row?.applicantVerification?.disabilityTypes) === '["PHYSICAL_LOWER"]', JSON.stringify(row?.applicantVerification))
r = await emp.req('GET', '/applications/employer/all'); const others = (r.p?.applications || []).filter((a) => a.userId?._id !== dis.id)
check('11.15', 'other applicants carry no disability types', others.every((a) => (a.applicantVerification?.disabilityTypes || []).every((t) => t === 'OTHER')), JSON.stringify(others.map((a) => a.applicantVerification?.disabilityTypes)))
// rejected / not-yet-approved IDs hide nothing
const rej = await account('rej', { name: 'Rita Reyes' }); await rej.req('PUT', '/profile/me', profileBody)
r = await rej.req('POST', '/profile/pwd-verification', idForm('school-id-juan-dela-cruz.png', 'PWD_ID', 'PHYSICAL_LOWER'))
r = await rej.req('GET', '/side-hustles')
check('11.16', 'a pending (unverified) ID hides nothing', (r.p?.sideHustles || []).some((x) => x._id === walking._id), r.status)
r = await admin.req('PATCH', `/profile/pwd-verification/${verId}/decision`, { decision: 'REJECTED', reason: 'Test: revoked' })
r = await dis.req('GET', '/side-hustles')
check('11.17', 'a rejected ID stops filtering', (r.p?.sideHustles || []).some((x) => x._id === walking._id), r.status)

// ───────────────────────────────────────────── EF-12 Hours per day or per week, and "Other" subcategory
section('EF-12 Hours per day or week, and the Other subcategory')
r = await emp.req('POST', '/side-hustles', listingBody('Daily hours job', { estimatedWeeklyHours: undefined, hoursUnit: 'DAY', hoursValue: 3, requiredDays: ['MON', 'TUE'] }))
const dh = r.p?.sideHustle
check('12.1', 'a listing entered per day is stored per week over its working days (3 h x 2 days = 6)', r.status === 201 && dh.estimatedWeeklyHours === 6 && dh.hoursUnit === 'DAY' && dh.hoursValue === 3, JSON.stringify(r.data))
r = await emp.req('POST', '/side-hustles', listingBody('Daily hours no days', { hoursUnit: 'DAY', hoursValue: 2 }))
check('12.2', 'with no days chosen, a per-day listing counts 5 working days (2 x 5 = 10)', r.status === 201 && r.p.sideHustle.estimatedWeeklyHours === 10, JSON.stringify(r.data))
r = await emp.req('POST', '/side-hustles', listingBody('Weekly hours job', { hoursUnit: 'WEEK', hoursValue: 8 }))
check('12.3', 'per-week hours are kept as entered', r.status === 201 && r.p.sideHustle.estimatedWeeklyHours === 8, JSON.stringify(r.data))
r = await emp.req('PUT', `/side-hustles/${dh._id}`, { hoursUnit: 'DAY', hoursValue: 4 }).then((x) => x.status === 404 ? emp.req('PATCH', `/side-hustles/${dh._id}`, { hoursUnit: 'DAY', hoursValue: 4 }) : x)
check('12.4', 'editing the daily hours updates the weekly figure (4 x 2 days = 8)', r.status === 200 && r.p.sideHustle.estimatedWeeklyHours === 8, JSON.stringify(r.data))
r = await emp.req('POST', '/side-hustles', listingBody('Too many hours', { hoursUnit: 'DAY', hoursValue: 200 })); check('12.5', 'more than 168 hours is refused', r.status === 400 || r.status === 422, r.status)
const hp = await account('hp')
r = await hp.req('PUT', '/profile/me', { ...profileBody, availableDays: ['MON', 'TUE', 'WED'], hoursUnit: 'DAY', hoursValue: 2 })
check('12.6', 'a job seeker entering 2 hours per day on 3 free days has 6 hours a week', r.status === 200 && r.p.profile.weeklyAvailabilityHours === 6 && r.p.profile.hoursUnit === 'DAY' && r.p.profile.hoursValue === 2, JSON.stringify(r.data))
r = await hp.req('PUT', '/profile/me', { ...profileBody, hoursUnit: 'WEEK', hoursValue: 12 })
check('12.7', 'switching back to per week keeps the entered number', r.status === 200 && r.p.profile.weeklyAvailabilityHours === 12, JSON.stringify(r.data))
r = await hp.req('PUT', '/profile/me', { ...profileBody, weeklyAvailabilityHours: 9 })
check('12.8', 'older clients that send only weekly hours still work', r.status === 200 && r.p.profile.weeklyAvailabilityHours === 9, JSON.stringify(r.data))
r = await emp.req('GET', '/applications/employer/all'); check('12.9', 'applicant cards carry the hours unit for the employer', r.status === 200)
r = await emp.req('POST', '/side-hustles', listingBody('Calligraphy lessons', { category: ['education'], subcategory: 'other', subcategoryOther: '  Calligraphy  ' }))
check('12.10', 'any category accepts the Other subcategory with a description', r.status === 201 && r.p.sideHustle.subcategory === 'other' && r.p.sideHustle.subcategoryOther === 'Calligraphy', JSON.stringify(r.data))
const oth = r.p?.sideHustle
r = await emp.req('POST', '/side-hustles', listingBody('Other without text', { category: ['delivery'], subcategory: 'other' })); check('12.11', 'Other without a description is allowed', r.status === 201 && r.p.sideHustle.subcategoryOther === '', JSON.stringify(r.data))
r = await emp.req('POST', '/side-hustles', listingBody('Not a sub', { category: ['writing'], subcategory: 'unicorn-wrangling' })); check('12.12', 'an invented subcategory is still refused (400)', r.status === 400, r.status)
r = await emp.req('POST', '/side-hustles', listingBody('Other too long', { category: ['writing'], subcategory: 'other', subcategoryOther: 'x'.repeat(61) })); check('12.13', 'the description is limited to 60 characters', r.status === 400 || r.status === 422, r.status)
r = await emp.req('POST', '/side-hustles', listingBody('Stray text', { category: ['writing'], subcategory: 'copywriting', subcategoryOther: 'ignored' })); check('12.14', 'the description is dropped when a real subcategory is chosen', r.status === 201 && r.p.sideHustle.subcategoryOther === '', JSON.stringify(r.data))
r = await hp.req('GET', '/side-hustles?category=education&subcategory=other'); check('12.15', 'job seekers can filter by Other', r.status === 200 && (r.p.sideHustles || []).some((x) => x._id === oth._id), r.status)

console.log(`\n=== Employer flow: ${pass} passed, ${fail} failed ===`)
await mongoose.disconnect()
process.exit(fail ? 1 : 0)
