import { useEffect, useState } from 'react'
import { disabilityLabel } from '../../../shared/accessibility'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { LuChevronDown, LuChevronUp, LuBadgeCheck, LuClock, LuMessageSquare, LuPaperclip, LuClipboardCheck, LuStar } from 'react-icons/lu'
import { listApplicants, decideApplicant, reviewWork, payWorker, getPaymentMethods, startNextRound } from '../../../services/employer/employer.service'
import { AttachmentList } from '../../../components/applications/AttachmentList'
import { MessageBox } from '../../../components/dashboard/MessageBox'
import { Badge, Card } from '../../../components/ui/Card'
import { Avatar, Section, InfoGrid, Chips, Quote, Steps, applicationSteps } from '../../../components/ui/Detail'
import { Button } from '../../../components/ui/Button'
import { Field, Input, Select } from '../../../components/ui/Input'
import { RatingSummary, ReviewList, RateWorkerForm } from '../../../components/dashboard/WorkerRatings'
import { StarRow } from '../../../components/ui/Stars'

const peso = (n) => `₱${Number(n || 0).toLocaleString('en-PH')}`
const TONE = { PENDING: 'amber', APPROVED: 'success', SUBMITTED: 'amber', COMPLETED: 'success', REJECTED: 'danger', CANCELLED: 'neutral' }
const LABEL = { PENDING: 'Pending', APPROVED: 'Approved, working', SUBMITTED: 'Work submitted', COMPLETED: 'Work verified', REJECTED: 'Rejected', CANCELLED: 'Cancelled' }

const PAYOUT_EMPLOYER = { WAITING: 'The worker still needs to add a payout account, then the money is sent.', PENDING: 'The money is being sent to the worker.', PROCESSING: 'The money is on its way to the worker.', SENT: 'The money was sent to the worker.', FAILED: 'Sending to the worker hit a problem. An administrator will retry it.' }

const PayForm = ({ app, busy, onPay, onCancel, gateways = {} }) => {
  const l = app.sideHustleId
  const [amount, setAmount] = useState(String(l?.payAmountMax || l?.payAmountMin || ''))
  const qr = app.workerQr
  const acct = app.workerPayoutAccount // where MICROLAUNCH sends the worker's money after a PayPal, GCash or Maya payment
  const real = Boolean(gateways.paypal || gateways.paymongo)
  const canGateway = real && Boolean(acct)
  const [method, setMethod] = useState(canGateway ? (gateways.paypal ? 'PAYPAL' : 'GCASH') : qr ? `QR_${qr.provider}` : real ? 'NONE' : 'MOCK_GCASH')
  return (
    <div className="mt-4 rounded-xl border border-ink-faint/20 bg-canvas p-4">
      <p className="mb-3 text-sm text-ink-muted">Listing pay: {peso(l?.payAmountMin)}{l?.payAmountMax && l.payAmountMax !== l.payAmountMin ? `–${peso(l.payAmountMax)}` : ''} ({(l?.payType || '').replace('_', ' ').toLowerCase()}). Enter what you are paying for this work.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Amount (PHP)"><Input type="number" min="1" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label="Payment method"><Select value={method} onChange={(e) => setMethod(e.target.value)}>
          {gateways.paypal ? <option value="PAYPAL" disabled={!acct}>PayPal</option> : null}
          {gateways.paymongo ? <option value="GCASH" disabled={!acct}>GCash</option> : null}
          {gateways.paymongo ? <option value="MAYA" disabled={!acct}>Maya</option> : null}
          {qr ? <option value={`QR_${qr.provider}`}>Scan the worker&apos;s {qr.providerLabel} QR code{qr.accountName ? ` (${qr.accountName})` : ''}</option> : <option value="QR_NONE" disabled>The worker has not uploaded a payment QR yet</option>}
          {real ? null : <option value="MOCK_GCASH">Instant simulated payment (test mode, no QR)</option>}
          {real && !qr && !acct ? <option value="NONE" disabled>Waiting for the worker&apos;s payout account</option> : null}
        </Select></Field>
      </div>
      {real && acct ? <p className="mt-3 text-sm text-ink-muted">Pay with PayPal, GCash or Maya and MICROLAUNCH sends the money on to the worker&apos;s {acct.providerLabel} account ({acct.accountName}, {acct.hint}) as soon as your payment is confirmed.</p> : null}
      {real && !acct ? <p className="mt-3 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-ink-900">{app.userId?.name || 'The worker'} has not added a payout account yet, so PayPal, GCash and Maya are unavailable for now. {qr ? 'You can pay by scanning their QR code instead, or wait until they add one.' : 'Ask them to add one on their profile.'}</p> : null}
      <div className="mt-3 flex gap-2">
        <Button size="sm" variant="accent" isLoading={busy} disabled={!(Number(amount) > 0) || method === 'QR_NONE' || method === 'NONE'} onClick={() => onPay({ amount: Number(amount), method })}>Pay {Number(amount) > 0 ? peso(amount) : ''}</Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  )
}

const EmployerApplicants = () => {
  const [apps, setApps] = useState([])
  const [filter, setFilter] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [openId, setOpenId] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const [acting, setActing] = useState(null) // { id, mode }
  const [ratingId, setRatingId] = useState(null)
  const [gateways, setGateways] = useState({})
  useEffect(() => { getPaymentMethods().then((r) => setGateways(r.data?.properties || {})).catch(() => {}) }, [])
  const navigate = useNavigate()

  const load = async (status = filter) => {
    try { const r = await listApplicants(status); setApps(r.data?.properties?.applications || []) }
    catch (e) { toast.error(e?.response?.data?.message || 'Could not load applicants') } finally { setIsLoading(false) }
  }
  useEffect(() => { setIsLoading(true); load(filter) }, [filter])

  const run = async (id, action, success) => {
    setBusyId(id)
    try { const r = await action(); toast.success(typeof success === 'function' ? success(r) : success); setActing(null) }
    catch (e) { toast.error(e?.response?.data?.message || 'Something went wrong') }
    finally { await load(); setBusyId(null) }
  }
  const decide = (id, status, msg) => run(id, () => decideApplicant(id, status, msg), status === 'REJECTED' ? 'Applicant rejected and notified' : 'Applicant approved and notified')
  const nextRound = (id, msg) => run(id, () => startNextRound(id, msg), (r) => `Round ${r.data?.properties?.round || ''} started. The worker was notified.`)
  const review = (id, decision, msg) => run(id, () => reviewWork(id, decision, msg), decision === 'ACCEPT' ? 'Work verified. You can pay now.' : 'Changes requested')
  const pay = (id, data) => run(id, () => payWorker({ applicationId: id, ...data }), (r) => {
    if (['DEMO_QR', 'WORKER_QR'].includes(r.data?.properties?.transaction?.provider)) { navigate('/employer/payments'); return 'Payment started. Scan the worker\'s QR code, send the money, then confirm it on this page.' }
    const url = r.data?.properties?.checkoutUrl
    if (url) { window.open(url, '_blank', 'noopener'); return 'Payment started. Finish it in the new tab, then press "Check status" under Payments.' }
    return 'Payment confirmed. The worker’s earnings were recorded automatically.'
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-semibold text-ink-900">Applicants &amp; Work</h1><p className="mt-1 text-sm text-ink-muted">Review applicants, verify their finished work, then pay them. Every decision is sent to the worker with your message.</p></div>
        <select aria-label="Filter by status" value={filter} onChange={(e) => setFilter(e.target.value)} className="rounded-xl border border-ink-faint/30 bg-surface px-3 py-2 text-sm text-ink-900 outline-none focus:border-ink-900">
          <option value="">All statuses</option>
          {Object.entries(LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>
      {isLoading ? <p className="text-sm text-ink-muted">Loading applicants...</p> : apps.length === 0 ? <Card className="text-center"><p className="text-sm font-medium text-ink-900">No applicants here yet</p><p className="mt-1 text-sm text-ink-muted">When job seekers apply to your listings they will show up here.</p></Card> : (
        <div className="space-y-4">{apps.map((app) => {
          const open = openId === app._id, p = app.applicantProfile, sh = app.sideHustleId, v = app.applicantVerification
          const paid = app.payment?.status === 'SUCCESS', paying = app.payment?.status === 'PENDING'
          const mode = acting?.id === app._id ? acting.mode : null
          return (
            <div key={app._id} className={`overflow-hidden rounded-2xl border bg-surface shadow-sm transition-shadow ${open ? 'border-ink-900/20 shadow-md' : 'border-ink-faint/15'}`}>
              <button type="button" onClick={() => setOpenId(open ? null : app._id)} aria-expanded={open} className="block w-full p-5 text-left">
                <div className="flex flex-wrap items-center gap-4">
                <Avatar name={app.userId?.name} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink-900">{app.userId?.name} <span className="text-xs font-normal text-ink-muted">{app.userId?.email}</span></p>
                  <p className="text-sm text-ink-muted">Applied for <span className="font-medium text-ink-900">{sh?.title}</span> &middot; {new Date(app.applicationDate).toLocaleDateString()}{sh?.openings ? <> &middot; {app.approvedCount} of {sh.openings} openings filled</> : null}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {v?.status === 'APPROVED' ? <Badge tone="success"><LuBadgeCheck className="mr-1 h-3 w-3" />ID verified{v.autoVerified ? ' (automatic)' : ''}</Badge> : null}{v?.disabilityTypes?.length ? <Badge tone="neutral">PWD: {v.disabilityTypes.map(disabilityLabel).join(', ')}</Badge> : null}
                  {app.workerRatings?.summary?.count ? <Badge tone="amber"><LuStar className="mr-1 h-3 w-3 fill-amber-500" />{app.workerRatings.summary.average.toFixed(1)} ({app.workerRatings.summary.count})</Badge> : null}
                  {app.round > 1 ? <Badge tone="neutral">Round {app.round}</Badge> : null}{app.paidRounds > 1 ? <Badge tone="success">Total paid {peso(app.totalPaid)}</Badge> : null}
                  {paid ? <Badge tone="success">{app.round > 1 ? 'This round paid' : 'Paid'} {peso(app.payment.amount)}</Badge> : paying ? <Badge tone="amber"><LuClock className="mr-1 h-3 w-3" />Payment pending</Badge> : null}
                  <Badge tone={TONE[app.applicationStatus] || 'neutral'}>{LABEL[app.applicationStatus] || app.applicationStatus}</Badge>
                  {open ? <LuChevronUp className="h-4 w-4 text-ink-muted" /> : <LuChevronDown className="h-4 w-4 text-ink-muted" />}
                </div>
                </div>
                {!open ? <div className="max-w-xl pt-3"><Steps steps={applicationSteps(app)} /></div> : null}
              </button>

              {open ? (
                <div className="space-y-6 border-t border-ink-faint/15 bg-canvas/40 p-5">
                  <div className="max-w-2xl"><Steps steps={applicationSteps(app)} /></div>
                  <div className="grid gap-6 lg:grid-cols-5">
                    <div className="space-y-6 lg:col-span-3">
                      <Section title="Applicant&rsquo;s message" icon={LuMessageSquare}>{app.coverNote ? <Quote>{app.coverNote}</Quote> : <p className="text-sm text-ink-muted">No message was included.</p>}</Section>
                      <Section title="Files sent with the application" icon={LuPaperclip}><AttachmentList attachments={app.attachments} /></Section>
                      {app.submission ? (
                        <Section title={`Proof of completed work · ${new Date(app.submission.submittedAt).toLocaleString()}`} icon={LuClipboardCheck}>
                          <div className="space-y-3 rounded-xl border border-amber-500/30 bg-amber-100/30 p-4">
                            <p className="whitespace-pre-wrap text-sm text-ink-900">{app.submission.note || 'No description. See the attached files.'}</p>
                            <AttachmentList attachments={app.submission.attachments} emptyText="No files attached" />
                          </div>
                        </Section>
                      ) : null}
                      {app.decisionMessage ? <Section title="Your message to the applicant"><Quote tone="success">{app.decisionMessage}</Quote></Section> : null}
                      {app.reviewNote && app.applicationStatus !== 'SUBMITTED' ? <Section title="Your review of the work"><Quote tone="success">{app.reviewNote}</Quote></Section> : null}
                    </div>
                    <aside className="lg:col-span-2">
                      <div className="rounded-xl border border-ink-faint/20 bg-surface p-4">
                        <div className="mb-3 flex items-center gap-3"><Avatar name={app.userId?.name} /><div><p className="text-sm font-semibold text-ink-900">Applicant profile</p><p className="text-xs text-ink-muted">{v?.status === 'APPROVED' ? 'Identity verified by the platform' : 'Identity not verified yet'}</p></div></div>
                        {p ? (
                          <div className="space-y-4">
                            <div><p className="mb-1.5 text-xs text-ink-muted">Skills</p><Chips items={p.skills} /></div>
                            <div><p className="mb-1.5 text-xs text-ink-muted">Interests</p><Chips items={p.interests} /></div>
                            <InfoGrid items={[
                              { label: 'Experience', value: p.experienceLevel ? p.experienceLevel[0] + p.experienceLevel.slice(1).toLowerCase() : null },
                              { label: 'Hours available', value: p.hoursUnit === 'DAY' ? `${p.hoursValue} per day (about ${p.weeklyAvailabilityHours} a week)` : `${p.weeklyAvailabilityHours} per week` },
                              { label: 'Location', value: p.location },
                              { label: 'Education', value: Array.isArray(p.qualifications) ? p.qualifications.join(', ') : p.qualifications, wide: true },
                              { label: 'About', value: p.bio, wide: true }
                            ]} />
                          </div>
                        ) : <p className="text-sm text-ink-muted">This applicant has not filled in a profile.</p>}
                      </div>
                      <div className="mt-4 rounded-xl border border-ink-faint/20 bg-surface p-4">
                        <p className="mb-2 text-sm font-semibold text-ink-900">Ratings from other employers</p>
                        <RatingSummary summary={app.workerRatings?.summary} empty="No ratings yet. This applicant has no rated work on the platform." />
                        {app.workerRatings?.reviews?.length ? <div className="mt-3"><ReviewList reviews={app.workerRatings.reviews} /></div> : null}
                      </div>
                    </aside>
                  </div>

                  <div className="border-t border-ink-faint/15 pt-5">
                    {mode === 'approve' ? <MessageBox label="Message to the applicant (next steps)" placeholder="e.g. Welcome aboard! Please start with the first batch and send photos when done." submitLabel="Approve applicant" busy={busyId === app._id} onSubmit={(m) => decide(app._id, 'APPROVED', m)} onCancel={() => setActing(null)} />
                      : mode === 'reject' ? <MessageBox label="Reason for rejection (sent to the applicant)" placeholder="e.g. We need someone with at least 6 months of customer-service experience." submitLabel="Reject and notify applicant" tone="danger" busy={busyId === app._id} onSubmit={(m) => decide(app._id, 'REJECTED', m)} onCancel={() => setActing(null)} />
                      : mode === 'accept' ? <MessageBox label="Confirmation message to the worker" placeholder="e.g. Everything is complete, thank you. I will send the payment today." submitLabel="Verify work" busy={busyId === app._id} onSubmit={(m) => review(app._id, 'ACCEPT', m)} onCancel={() => setActing(null)} />
                      : mode === 'changes' ? <MessageBox label="What should the worker change?" placeholder="e.g. Captions 4 and 7 need a call to action." submitLabel="Request changes" tone="danger" busy={busyId === app._id} onSubmit={(m) => review(app._id, 'REQUEST_CHANGES', m)} onCancel={() => setActing(null)} />
                      : mode === 'nextround' ? <MessageBox label={`Instructions for round ${(app.round || 1) + 1}`} placeholder="e.g. Same task again for next week: please send the new batch by Friday." submitLabel={`Start round ${(app.round || 1) + 1}`} busy={busyId === app._id} onSubmit={(m) => nextRound(app._id, m)} onCancel={() => setActing(null)} />
                      : mode === 'pay' ? <PayForm gateways={gateways} app={app} busy={busyId === app._id} onPay={(d) => pay(app._id, d)} onCancel={() => setActing(null)} />
                      : ratingId === app._id ? <RateWorkerForm application={app} existing={app.myRating} onCancel={() => setRatingId(null)} onSaved={() => { setRatingId(null); load() }} />
                      : (
                        <div className="flex flex-wrap items-center gap-2">
                          {app.applicationStatus === 'PENDING' ? (<>
                            <Button size="sm" variant="accent" onClick={() => setActing({ id: app._id, mode: 'approve' })}>Approve</Button>
                            <Button size="sm" variant="ghost" className="border border-danger-600/30 text-danger-600" onClick={() => setActing({ id: app._id, mode: 'reject' })}>Reject</Button>
                          </>) : null}
                          {app.applicationStatus === 'APPROVED' ? <><p className="text-sm text-ink-muted">Waiting for the worker to submit proof of the finished work{app.round > 1 ? ` for round ${app.round}` : ''}.</p><Button size="sm" variant="ghost" className="border border-danger-600/30 text-danger-600" onClick={() => setActing({ id: app._id, mode: 'reject' })}>Withdraw approval</Button></> : null}
                          {app.applicationStatus === 'SUBMITTED' ? (<>
                            <Button size="sm" variant="accent" onClick={() => setActing({ id: app._id, mode: 'accept' })}>Verify work</Button>
                            <Button size="sm" variant="ghost" className="border border-ink-faint/30" onClick={() => setActing({ id: app._id, mode: 'changes' })}>Request changes</Button>
                          </>) : null}
                          {app.applicationStatus === 'COMPLETED' && !paid && !paying ? <Button size="sm" variant="accent" onClick={() => setActing({ id: app._id, mode: 'pay' })}>Pay worker</Button> : null}
                          {app.applicationStatus === 'COMPLETED' ? (app.myRating
                            ? <button type="button" onClick={() => setRatingId(app._id)} className="inline-flex items-center gap-2 rounded-xl border border-amber-500/40 px-3 py-1.5 text-sm text-amber-500 hover:bg-amber-100/30"><StarRow value={app.myRating.stars} size="h-3.5 w-3.5" /> Your rating &middot; Edit</button>
                            : <Button size="sm" variant="ghost" className="border border-amber-500/40 text-amber-500" onClick={() => setRatingId(app._id)}><LuStar className="h-3.5 w-3.5" /> Rate this worker</Button>) : null}
                          {paying ? <Link to="/employer/payments" className="text-sm font-medium text-amber-500 hover:underline">Finish or check the payment under Payments</Link> : null}
                          {paid ? <p className="text-sm text-success-600">Paid {peso(app.payment.amount)}. The worker&rsquo;s earnings were recorded automatically.{app.payment.payout ? ` ${PAYOUT_EMPLOYER[app.payment.payout.status] || ''}` : ''}</p> : null}
                          {app.applicationStatus === 'COMPLETED' && paid ? <><Button size="sm" variant="ghost" className="border border-ink-faint/30" onClick={() => setActing({ id: app._id, mode: 'nextround' })}>Start round {(app.round || 1) + 1}</Button><span className="text-xs text-ink-muted">Need more work from this person? Start another round. Otherwise the job is finished.</span></> : null}
                        </div>
                      )}
                  </div>
                </div>
              ) : null}
            </div>
          )
        })}</div>
      )}
    </div>
  )
}
export default EmployerApplicants
