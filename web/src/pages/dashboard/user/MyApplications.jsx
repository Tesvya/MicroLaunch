import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { LuBriefcase, LuX, LuArrowRight, LuMessageSquare, LuPaperclip, LuClipboardCheck } from 'react-icons/lu'
import { useApplicationsStore } from '../../../store/user/applications.store'
import { submitWork, requestPayment } from '../../../services/user/applications.service'
import { WorkerPayWaiting } from '../../../components/payments/WorkerPayWaiting'
import { AttachmentList } from '../../../components/applications/AttachmentList'
import { FilePicker } from '../../../components/dashboard/FilePicker'
import { Card, Badge } from '../../../components/ui/Card'
import { Avatar, Section, Quote, Steps, applicationSteps } from '../../../components/ui/Detail'
import { Button } from '../../../components/ui/Button'
import { Field, Input, Select, Textarea } from '../../../components/ui/Input'

const peso = (n) => `₱${Number(n || 0).toLocaleString('en-PH')}`
const TONE = { PENDING: 'amber', APPROVED: 'success', SUBMITTED: 'amber', REJECTED: 'danger', COMPLETED: 'success', CANCELLED: 'neutral' }
const LABEL = { PENDING: 'PENDING REVIEW', APPROVED: 'APPROVED · DO THE WORK', SUBMITTED: 'WAITING FOR VERIFICATION', COMPLETED: 'WORK VERIFIED', REJECTED: 'REJECTED', CANCELLED: 'CANCELLED' }

const WorkForm = ({ app, onDone, onCancel }) => {
  const [note, setNote] = useState('')
  const [files, setFiles] = useState([])
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    setBusy(true)
    try { const f = new FormData(); f.append('note', note); files.forEach((x) => f.append('files', x)); await submitWork(app._id, f); toast.success('Sent to the employer for verification'); onDone() }
    catch (e) { toast.error(e?.response?.data?.message || 'Could not submit your work') } finally { setBusy(false) }
  }
  return (
    <div className="mt-4 space-y-3 rounded-xl border border-ink-faint/20 bg-canvas p-4">
      <Field label="What did you complete?" hint="Describe the finished work. Screenshots, photos or documents help the employer verify it."><Textarea rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Wrote all 10 captions and posted them on the page. Screenshots attached." /></Field>
      <FilePicker files={files} onFiles={setFiles} label="Attach proof" />
      <div className="flex gap-2"><Button size="sm" variant="accent" isLoading={busy} disabled={note.trim().length < 10 && files.length === 0} onClick={submit}>Submit proof of work</Button><Button size="sm" variant="ghost" onClick={onCancel}>Cancel</Button></div>
    </div>
  )
}

const PAYOUT_NAME = { PAYPAL: 'PayPal', GCASH: 'GCash', MAYA: 'Maya' }
/** Is the worker's money on its way? Shows where MICROLAUNCH is sending it and how far along it is. */
const PayoutLine = ({ payout }) => {
  const to = PAYOUT_NAME[payout.provider] || 'your payout account'
  const test = payout.mode === 'SIMULATED' ? ' (test mode, no real money moves)' : ''
  if (payout.status === 'SENT') return <span className="text-success-600">Sent to your {to}{test}.</span>
  if (payout.status === 'PROCESSING') return <span>On its way to your {to}. This can take a little while.</span>
  if (payout.status === 'PENDING') return <span>Being sent to your {to}.</span>
  if (payout.status === 'FAILED') return <span className="text-danger-600">We could not send it to your {to} yet. Check your payout account on your <Link to="/app/profile" className="font-medium underline">profile</Link>; an administrator will retry it.</span>
  return <span className="text-amber-500">Waiting for you: add your payout account on your <Link to="/app/profile" className="font-medium underline">profile</Link> and we will send it.</span>
}

// Worker asks to be paid for verified work. The employer scans the worker's own uploaded payment QR and confirms.
const RequestPaymentForm = ({ app, onDone, onCancel }) => {
  const l = app.sideHustleId
  const [amount, setAmount] = useState(String(l?.payAmountMax || l?.payAmountMin || ''))
  const [busy, setBusy] = useState(false)
  const go = async () => {
    setBusy(true)
    try { await requestPayment({ applicationId: app._id, amount: Number(amount) }); toast.success('Payment requested. The employer will scan your payment QR code.'); onDone() }
    catch (e) { toast.error(e?.response?.data?.message || 'Could not request payment') } finally { setBusy(false) }
  }
  return (
    <div className="space-y-3 rounded-xl border border-ink-faint/20 bg-canvas p-4">
      <p className="text-sm text-ink-muted">Listing pay: {peso(l?.payAmountMin)}{l?.payAmountMax && l.payAmountMax !== l.payAmountMin ? `–${peso(l.payAmountMax)}` : ''} ({(l?.payType || '').replace('_', ' ').toLowerCase()}). Enter the amount you are asking for. The employer sees it before approving.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Amount (PHP)"><Input type="number" min="1" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
      </div>
      <div className="flex gap-2"><Button size="sm" variant="accent" isLoading={busy} disabled={!(Number(amount) > 0)} onClick={go}>Request {Number(amount) > 0 ? peso(amount) : 'payment'}</Button><Button size="sm" variant="ghost" onClick={onCancel}>Cancel</Button></div>
    </div>
  )
}

const MyApplications = () => {
  const { applications, isLoading, fetchMyApplications, cancel } = useApplicationsStore()
  const [cancellingId, setCancellingId] = useState(null)
  const [workId, setWorkId] = useState(null)
  const [payId, setPayId] = useState(null)
  useEffect(() => { fetchMyApplications() }, [])

  const handleCancel = async (id) => {
    if (!confirm('Cancel this application? You can apply again later.')) return
    setCancellingId(id)
    try { await cancel(id); toast.success('Application cancelled') }
    catch (error) { toast.error(error?.response?.data?.message || 'Could not cancel application') }
    finally { setCancellingId(null) }
  }

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-semibold text-ink-900">My Applications</h1><p className="mt-1 text-sm text-ink-muted">Track each job from application to payment: the employer reviews you, you do the work and submit proof, they verify it and pay you.</p></div>
      {isLoading ? <p className="text-sm text-ink-muted">Loading your applications...</p>
        : applications.length === 0 ? (
          <Card className="text-center">
            <LuBriefcase className="mx-auto mb-3 h-8 w-8 text-ink-faint" />
            <p className="text-sm font-medium text-ink-900">No applications yet</p>
            <p className="mt-1 text-sm text-ink-muted">Browse side-hustles and apply to opportunities that interest you.</p>
            <Link to="/app/explore" className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-amber-500 hover:underline">Browse opportunities <LuArrowRight className="h-4 w-4" /></Link>
          </Card>
        ) : (
          <div className="space-y-4">
            {applications.map((app) => {
              const l = app.sideHustleId
              const st = app.applicationStatus
              return (
                <Card key={app._id} className="space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <Avatar name={l?.employerId?.name || l?.title} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold text-ink-900">{l?.title || 'Side-hustle listing'}</h3><Badge tone={TONE[st] || 'neutral'}>{LABEL[st] || st}</Badge>{app.round > 1 ? <Badge tone="neutral">Round {app.round}</Badge> : null}{app.paidRounds > 0 && app.round > 1 ? <Badge tone="success">Paid so far {peso(app.totalPaid)}</Badge> : null}</div>
                        <p className="mt-1 text-xs text-ink-muted">{[l?.employerId?.name ? `by ${l.employerId.name}` : null, l?.workMode, l?.payAmountMin ? `₱${l.payAmountMin}–${l.payAmountMax}` : null, `Applied ${new Date(app.applicationDate).toLocaleDateString()}`].filter(Boolean).join(' · ')}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {l?._id ? <Link to={`/app/explore/${l._id}`} className="inline-flex items-center gap-1 rounded-xl border border-ink-faint/30 px-3 py-1.5 text-xs font-medium text-ink-muted hover:border-ink-900/40 hover:text-ink-900">{['CANCELLED', 'REJECTED'].includes(st) && l.status === 'ACTIVE' ? 'Apply again' : 'View listing'}</Link> : null}
                      {st === 'PENDING' ? <button onClick={() => handleCancel(app._id)} disabled={cancellingId === app._id} className="inline-flex items-center gap-1 rounded-xl border border-danger-600/30 px-3 py-1.5 text-xs font-medium text-danger-600 hover:bg-danger-100 disabled:opacity-50"><LuX className="h-3.5 w-3.5" /> Cancel</button> : null}
                    </div>
                  </div>

                  <div className="max-w-2xl"><Steps steps={applicationSteps(app)} /></div>

                  <div className="space-y-3">
                    {st === 'REJECTED' ? <Quote tone="danger" title="Reason for rejection">{app.decisionMessage || 'No reason was recorded.'}</Quote> : null}
                    {['APPROVED', 'SUBMITTED', 'COMPLETED'].includes(st) && app.decisionMessage ? <Quote tone="success" title="Message from the employer">{app.decisionMessage}</Quote> : null}
                    {st === 'APPROVED' && app.reviewNote ? <Quote tone="amber" title="The employer asked for changes">{app.reviewNote}</Quote> : null}
                    {st === 'COMPLETED' && app.reviewNote ? <Quote tone="success" title="Your work was verified">{app.reviewNote}</Quote> : null}
                  </div>

                  {st === 'APPROVED' ? (workId === app._id
                    ? <WorkForm app={app} onDone={() => { setWorkId(null); fetchMyApplications() }} onCancel={() => setWorkId(null)} />
                    : <div><Button size="sm" variant="accent" onClick={() => setWorkId(app._id)}>Submit proof of finished work</Button></div>) : null}
                  {st === 'SUBMITTED' ? <p className="text-sm text-ink-muted">You sent your proof on {new Date(app.submission?.submittedAt).toLocaleString()}. The employer is checking it.</p> : null}
                  {st === 'COMPLETED' ? (
                    app.payment?.status === 'PENDING' && app.payment.requestedBy === 'WORKER'
                      ? <WorkerPayWaiting tx={app.payment} onChange={fetchMyApplications} />
                      : (!app.payment || app.payment.status === 'FAILED') && payId !== app._id
                        ? <div className="flex flex-wrap items-center gap-3 rounded-xl bg-canvas px-4 py-3 text-sm text-ink-900"><span className="flex-1">Verified. {app.payment?.status === 'FAILED' ? 'The last payment was closed. ' : ''}Request your payment and the employer scans the payment QR code from your profile, or wait for them to pay you.</span><Button size="sm" variant="accent" onClick={() => setPayId(app._id)}>Request payment</Button></div>
                        : (!app.payment || app.payment.status === 'FAILED') ? <RequestPaymentForm app={app} onDone={() => { setPayId(null); fetchMyApplications() }} onCancel={() => setPayId(null)} />
                    : <p className="rounded-xl bg-canvas px-4 py-3 text-sm text-ink-900">{app.payment?.status === 'SUCCESS' ? <>Paid <span className="font-semibold text-success-600">{peso(app.payment.amount)}</span> &middot; ref {app.payment.referenceNumber}. It is in your <Link to="/app/income" className="font-medium underline">Income Tracker</Link>.{app.payment.payout ? <span className="mt-1 block"><PayoutLine payout={app.payment.payout} /></span> : null}</>
                      : app.payment?.status === 'PENDING' ? 'The employer started the payment. It will be confirmed here once it goes through.'
                      : 'Verified. Waiting for the employer to send your payment.'}</p>
                  ) : null}

                  {app.coverNote || app.attachments?.length || app.submission ? (
                    <div className="grid gap-5 border-t border-ink-faint/15 pt-5 lg:grid-cols-2">
                      {app.coverNote ? <Section title="Your message" icon={LuMessageSquare}><Quote>{app.coverNote}</Quote></Section> : null}
                      {app.attachments?.length ? <Section title="Files you sent" icon={LuPaperclip} className={app.coverNote ? '' : 'lg:col-span-2'}><AttachmentList attachments={app.attachments} /></Section> : null}
                      {app.submission?.attachments?.length || app.submission?.note ? (
                        <Section title="Your proof of work" icon={LuClipboardCheck} className="lg:col-span-2">
                          {app.submission.note ? <div className="mb-3"><Quote>{app.submission.note}</Quote></div> : null}
                          <AttachmentList attachments={app.submission.attachments} emptyText="No files attached" />
                        </Section>
                      ) : null}
                    </div>
                  ) : null}
                </Card>
              )
            })}
          </div>
        )}
    </div>
  )
}
export default MyApplications
