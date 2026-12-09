import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { LuChevronDown, LuChevronUp, LuBadgeCheck, LuClock } from 'react-icons/lu'
import { listApplicants, decideApplicant, reviewWork, payWorker } from '../../../services/employer/employer.service'
import { AttachmentList } from '../../../components/applications/AttachmentList'
import { MessageBox } from '../../../components/dashboard/MessageBox'
import { Badge } from '../../../components/ui/Card'
import { Button } from '../../../components/ui/Button'
import { Field, Input, Select } from '../../../components/ui/Input'

const peso = (n) => `₱${Number(n || 0).toLocaleString('en-PH')}`
const TONE = { PENDING: 'amber', APPROVED: 'success', SUBMITTED: 'amber', COMPLETED: 'success', REJECTED: 'danger', CANCELLED: 'neutral' }
const LABEL = { PENDING: 'Pending', APPROVED: 'Approved, working', SUBMITTED: 'Work submitted', COMPLETED: 'Work verified', REJECTED: 'Rejected', CANCELLED: 'Cancelled' }
const list = (a) => (Array.isArray(a) ? a.join(', ') : a) || '—'
const H = ({ children }) => <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{children}</p>

const PayForm = ({ app, busy, onPay, onCancel }) => {
  const l = app.sideHustleId
  const [amount, setAmount] = useState(String(l?.payAmountMax || l?.payAmountMin || ''))
  const [method, setMethod] = useState('MOCK_GCASH')
  return (
    <div className="mt-4 rounded-xl border border-ink-faint/20 bg-canvas p-4">
      <p className="mb-3 text-sm text-ink-muted">Listing pay: {peso(l?.payAmountMin)}{l?.payAmountMax && l.payAmountMax !== l.payAmountMin ? `–${peso(l.payAmountMax)}` : ''} ({(l?.payType || '').replace('_', ' ').toLowerCase()}). Enter what you are paying for this work.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Amount (PHP)"><Input type="number" min="1" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label="Payment method"><Select value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="MOCK_GCASH">Simulated GCash (demo, no real money)</option>
          <option value="PAYPAL">PayPal</option><option value="GCASH">GCash (PayMongo)</option><option value="MAYA">Maya (PayMongo)</option>
        </Select></Field>
      </div>
      <div className="mt-3 flex gap-2">
        <Button size="sm" variant="accent" isLoading={busy} disabled={!(Number(amount) > 0)} onClick={() => onPay({ amount: Number(amount), method })}>Pay {Number(amount) > 0 ? peso(amount) : ''}</Button>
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
  const review = (id, decision, msg) => run(id, () => reviewWork(id, decision, msg), decision === 'ACCEPT' ? 'Work verified. You can pay now.' : 'Changes requested')
  const pay = (id, data) => run(id, () => payWorker({ applicationId: id, ...data }), (r) => {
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
      {isLoading ? <p className="text-sm text-ink-muted">Loading applicants...</p> : apps.length === 0 ? <p className="text-sm text-ink-muted">No applicants here yet.</p> : (
        <div className="space-y-3">{apps.map((app) => {
          const open = openId === app._id, p = app.applicantProfile, sh = app.sideHustleId, v = app.applicantVerification
          const paid = app.payment?.status === 'SUCCESS', paying = app.payment?.status === 'PENDING'
          const mode = acting?.id === app._id ? acting.mode : null
          return (
            <div key={app._id} className="rounded-2xl border border-ink-faint/15 bg-surface p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-ink-900">{app.userId?.name} <span className="text-xs font-normal text-ink-muted">{app.userId?.email}</span></p>
                  <p className="text-sm text-ink-muted">For <span className="text-ink-900">{sh?.title}</span> &middot; {new Date(app.applicationDate).toLocaleDateString()}{sh?.openings ? <> &middot; {app.approvedCount} of {sh.openings} openings filled</> : null}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {v?.status === 'APPROVED' ? <Badge tone="success"><LuBadgeCheck className="mr-1 h-3 w-3" />ID verified{v.autoVerified ? ' (automatic)' : ''}</Badge> : null}
                  {paid ? <Badge tone="success">Paid {peso(app.payment.amount)}</Badge> : paying ? <Badge tone="amber"><LuClock className="mr-1 h-3 w-3" />Payment pending</Badge> : null}
                  <Badge tone={TONE[app.applicationStatus] || 'neutral'}>{LABEL[app.applicationStatus] || app.applicationStatus}</Badge>
                  <button onClick={() => setOpenId(open ? null : app._id)} className="inline-flex items-center gap-1 rounded-lg border border-ink-faint/30 px-3 py-1 text-xs font-medium text-ink-900">{open ? <>Hide <LuChevronUp className="h-3.5 w-3.5" /></> : <>Review <LuChevronDown className="h-3.5 w-3.5" /></>}</button>
                </div>
              </div>

              {open ? (
                <div className="mt-4 space-y-4 border-t border-ink-faint/15 pt-4 text-sm">
                  <div><H>Applicant&rsquo;s message</H><p className="mt-1 whitespace-pre-wrap text-ink-900">{app.coverNote || 'No message was included.'}</p></div>
                  <div><H>Files sent with the application</H><div className="mt-1"><AttachmentList attachments={app.attachments} /></div></div>
                  <div><H>Applicant profile</H>
                    {p ? <dl className="mt-1 grid gap-x-6 gap-y-1 sm:grid-cols-2">
                      <div><dt className="inline text-ink-muted">Skills: </dt><dd className="inline text-ink-900">{list(p.skills)}</dd></div>
                      <div><dt className="inline text-ink-muted">Interests: </dt><dd className="inline text-ink-900">{list(p.interests)}</dd></div>
                      <div><dt className="inline text-ink-muted">Experience: </dt><dd className="inline text-ink-900">{p.experienceLevel || '—'}</dd></div>
                      <div><dt className="inline text-ink-muted">Hours/week: </dt><dd className="inline text-ink-900">{p.weeklyAvailabilityHours ?? '—'}</dd></div>
                      <div><dt className="inline text-ink-muted">Qualifications: </dt><dd className="inline text-ink-900">{list(p.qualifications)}</dd></div>
                      <div><dt className="inline text-ink-muted">Location: </dt><dd className="inline text-ink-900">{p.location || '—'}</dd></div>
                      {p.bio ? <div className="sm:col-span-2"><dt className="inline text-ink-muted">Bio: </dt><dd className="inline text-ink-900">{p.bio}</dd></div> : null}
                    </dl> : <p className="mt-1 text-ink-muted">This applicant has not filled in a profile.</p>}
                  </div>
                  {app.decisionMessage ? <div><H>Your message to the applicant</H><p className="mt-1 whitespace-pre-wrap text-ink-900">{app.decisionMessage}</p></div> : null}
                  {app.submission ? (
                    <div className="rounded-xl border border-amber-500/30 bg-amber-100/30 p-4">
                      <H>Proof of completed work &middot; {new Date(app.submission.submittedAt).toLocaleString()}</H>
                      <p className="mt-1 whitespace-pre-wrap text-ink-900">{app.submission.note || 'No description. See the attached files.'}</p>
                      <div className="mt-2"><AttachmentList attachments={app.submission.attachments} emptyText="No files attached" /></div>
                    </div>
                  ) : null}
                  {app.reviewNote && app.applicationStatus !== 'SUBMITTED' ? <div><H>Your review of the work</H><p className="mt-1 whitespace-pre-wrap text-ink-900">{app.reviewNote}</p></div> : null}

                  {mode === 'approve' ? <MessageBox label="Message to the applicant (next steps)" placeholder="e.g. Welcome aboard! Please start with the first batch and send photos when done." submitLabel="Approve applicant" busy={busyId === app._id} onSubmit={(m) => decide(app._id, 'APPROVED', m)} onCancel={() => setActing(null)} />
                    : mode === 'reject' ? <MessageBox label="Reason for rejection (sent to the applicant)" placeholder="e.g. We need someone with at least 6 months of customer-service experience." submitLabel="Reject and notify applicant" tone="danger" busy={busyId === app._id} onSubmit={(m) => decide(app._id, 'REJECTED', m)} onCancel={() => setActing(null)} />
                    : mode === 'accept' ? <MessageBox label="Confirmation message to the worker" placeholder="e.g. Everything is complete, thank you. I will send the payment today." submitLabel="Verify work" busy={busyId === app._id} onSubmit={(m) => review(app._id, 'ACCEPT', m)} onCancel={() => setActing(null)} />
                    : mode === 'changes' ? <MessageBox label="What should the worker change?" placeholder="e.g. Captions 4 and 7 need a call to action." submitLabel="Request changes" tone="danger" busy={busyId === app._id} onSubmit={(m) => review(app._id, 'REQUEST_CHANGES', m)} onCancel={() => setActing(null)} />
                    : mode === 'pay' ? <PayForm app={app} busy={busyId === app._id} onPay={(d) => pay(app._id, d)} onCancel={() => setActing(null)} />
                    : (
                      <div className="flex flex-wrap gap-2">
                        {app.applicationStatus === 'PENDING' ? (<>
                          <Button size="sm" variant="accent" onClick={() => setActing({ id: app._id, mode: 'approve' })}>Approve</Button>
                          <Button size="sm" variant="ghost" className="border border-danger-600/30 text-danger-600" onClick={() => setActing({ id: app._id, mode: 'reject' })}>Reject</Button>
                        </>) : null}
                        {app.applicationStatus === 'APPROVED' ? <Button size="sm" variant="ghost" className="border border-danger-600/30 text-danger-600" onClick={() => setActing({ id: app._id, mode: 'reject' })}>Withdraw approval</Button> : null}
                        {app.applicationStatus === 'SUBMITTED' ? (<>
                          <Button size="sm" variant="accent" onClick={() => setActing({ id: app._id, mode: 'accept' })}>Verify work</Button>
                          <Button size="sm" variant="ghost" className="border border-ink-faint/30" onClick={() => setActing({ id: app._id, mode: 'changes' })}>Request changes</Button>
                        </>) : null}
                        {app.applicationStatus === 'COMPLETED' && !paid && !paying ? <Button size="sm" variant="accent" onClick={() => setActing({ id: app._id, mode: 'pay' })}>Pay worker</Button> : null}
                        {paying ? <Link to="/employer/payments" className="text-sm font-medium text-amber-500 hover:underline">Finish or check the payment under Payments</Link> : null}
                      </div>
                    )}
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
