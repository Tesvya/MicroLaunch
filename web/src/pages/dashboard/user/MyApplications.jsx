import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { LuBriefcase, LuX, LuArrowRight } from 'react-icons/lu'
import { useApplicationsStore } from '../../../store/user/applications.store'
import { submitWork } from '../../../services/user/applications.service'
import { AttachmentList } from '../../../components/applications/AttachmentList'
import { FilePicker } from '../../../components/dashboard/FilePicker'
import { Card, Badge } from '../../../components/ui/Card'
import { Button } from '../../../components/ui/Button'
import { Field, Textarea } from '../../../components/ui/Input'

const peso = (n) => `₱${Number(n || 0).toLocaleString('en-PH')}`
const TONE = { PENDING: 'amber', APPROVED: 'success', SUBMITTED: 'amber', REJECTED: 'danger', COMPLETED: 'success', CANCELLED: 'neutral' }
const LABEL = { PENDING: 'PENDING REVIEW', APPROVED: 'APPROVED · DO THE WORK', SUBMITTED: 'WAITING FOR VERIFICATION', COMPLETED: 'WORK VERIFIED', REJECTED: 'REJECTED', CANCELLED: 'CANCELLED' }
const Note = ({ tone, title, children }) => (
  <div className={`mt-4 rounded-xl border px-4 py-3 ${tone}`}><p className="text-xs font-semibold uppercase tracking-wide">{title}</p><p className="mt-1 whitespace-pre-line text-sm text-ink-900">{children}</p></div>
)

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

const MyApplications = () => {
  const { applications, isLoading, fetchMyApplications, cancel } = useApplicationsStore()
  const [cancellingId, setCancellingId] = useState(null)
  const [workId, setWorkId] = useState(null)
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
              return (
                <Card key={app._id}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold text-ink-900">{l?.title || 'Side-hustle listing'}</h3><Badge tone={TONE[app.applicationStatus] || 'neutral'}>{LABEL[app.applicationStatus] || app.applicationStatus}</Badge></div>
                      <p className="mt-1 text-xs text-ink-muted">{[l?.employerId?.name ? `by ${l.employerId.name}` : null, l?.workMode, l?.payAmountMin ? `₱${l.payAmountMin}–${l.payAmountMax}` : null, `Applied ${new Date(app.applicationDate).toLocaleDateString()}`].filter(Boolean).join(' · ')}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {l?._id ? <Link to={`/app/explore/${l._id}`} className="inline-flex items-center gap-1 rounded-xl border border-ink-faint/30 px-3 py-1.5 text-xs font-medium text-ink-muted hover:border-ink-900/40 hover:text-ink-900">{['CANCELLED', 'REJECTED'].includes(app.applicationStatus) && l.status === 'ACTIVE' ? 'Apply again' : 'View listing'}</Link> : null}
                      {app.applicationStatus === 'PENDING' ? <button onClick={() => handleCancel(app._id)} disabled={cancellingId === app._id} className="inline-flex items-center gap-1 rounded-xl border border-danger-600/30 px-3 py-1.5 text-xs font-medium text-danger-600 hover:bg-danger-100 disabled:opacity-50"><LuX className="h-3.5 w-3.5" /> Cancel</button> : null}
                    </div>
                  </div>

                  {app.applicationStatus === 'REJECTED' ? <Note tone="border-danger-600/25 bg-danger-100/50 text-danger-600" title="Reason for rejection">{app.decisionMessage || 'No reason was recorded.'}</Note> : null}
                  {['APPROVED', 'SUBMITTED', 'COMPLETED'].includes(app.applicationStatus) && app.decisionMessage ? <Note tone="border-success-600/25 bg-success-100/50 text-success-600" title="Message from the employer">{app.decisionMessage}</Note> : null}
                  {app.applicationStatus === 'APPROVED' && app.reviewNote ? <Note tone="border-amber-500/30 bg-amber-100/40 text-ink-900" title="The employer asked for changes">{app.reviewNote}</Note> : null}
                  {app.applicationStatus === 'COMPLETED' && app.reviewNote ? <Note tone="border-success-600/25 bg-success-100/50 text-success-600" title="Your work was verified">{app.reviewNote}</Note> : null}

                  {app.applicationStatus === 'APPROVED' ? (workId === app._id
                    ? <WorkForm app={app} onDone={() => { setWorkId(null); fetchMyApplications() }} onCancel={() => setWorkId(null)} />
                    : <div className="mt-4"><Button size="sm" variant="accent" onClick={() => setWorkId(app._id)}>Submit proof of finished work</Button></div>) : null}
                  {app.applicationStatus === 'SUBMITTED' ? <p className="mt-4 text-sm text-ink-muted">You sent your proof on {new Date(app.submission?.submittedAt).toLocaleString()}. The employer is checking it.</p> : null}
                  {app.applicationStatus === 'COMPLETED' ? (
                    <p className="mt-4 text-sm text-ink-900">{app.payment?.status === 'SUCCESS' ? <>Paid <span className="font-semibold text-success-600">{peso(app.payment.amount)}</span> &middot; ref {app.payment.referenceNumber}. It is in your <Link to="/app/income" className="font-medium underline">Income Tracker</Link>.</>
                      : app.payment?.status === 'PENDING' ? 'The employer started the payment. It will be confirmed here once it goes through.'
                      : 'Verified. Waiting for the employer to send your payment.'}</p>
                  ) : null}

                  {app.coverNote ? <div className="mt-4"><p className="text-xs font-medium text-ink-muted">Your message</p><p className="mt-1 whitespace-pre-line text-sm italic text-ink-900">&ldquo;{app.coverNote}&rdquo;</p></div> : null}
                  {app.attachments?.length ? <div className="mt-4"><p className="mb-1.5 text-xs font-medium text-ink-muted">Files you sent</p><AttachmentList attachments={app.attachments} /></div> : null}
                  {app.submission?.attachments?.length || app.submission?.note ? <div className="mt-4"><p className="mb-1.5 text-xs font-medium text-ink-muted">Your proof of work</p>{app.submission.note ? <p className="mb-2 whitespace-pre-line text-sm text-ink-900">{app.submission.note}</p> : null}<AttachmentList attachments={app.submission.attachments} emptyText="No files attached" /></div> : null}
                </Card>
              )
            })}
          </div>
        )}
    </div>
  )
}
export default MyApplications
