import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { LuTriangleAlert } from 'react-icons/lu'
import { useAuth } from '../../../hooks/useAuth.hook'
import { listMyApplications } from '../../../services/user/applications.service'
import { listApplicants } from '../../../services/employer/employer.service'
import { createDispute, listMyDisputes } from '../../../services/shared/disputes.service'
import { ReportForm } from '../../../components/dashboard/ReportForm'
import { Card, Badge } from '../../../components/ui/Card'
import { Button } from '../../../components/ui/Button'
import { Field, Select } from '../../../components/ui/Input'

const TONE = { OPEN: 'amber', RESOLVED: 'success', DISMISSED: 'neutral' }
/** Report a problem to the administrators and follow what happened. Used by job seekers and employers. */
const MyReports = () => {
  const { user } = useAuth()
  const isEmployer = (user?.role || '').toUpperCase() === 'EMPLOYER'
  const [reports, setReports] = useState([])
  const [apps, setApps] = useState([])
  const [appId, setAppId] = useState('')
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const load = () => listMyDisputes().then((r) => setReports(r.data?.properties?.disputes || [])).catch(() => {})
  useEffect(() => {
    load()
    const get = isEmployer ? listApplicants() : listMyApplications()
    get.then((r) => { const a = r.data?.properties?.applications || []; setApps(a); setAppId(a[0]?._id || '') }).catch(() => {})
  }, [])
  const send = async (data) => {
    setBusy(true)
    try { await createDispute({ applicationId: appId, ...data }); toast.success('Report sent to the administrators'); setOpen(false); load() }
    catch (e) { toast.error(e?.response?.data?.message || 'Could not send the report') } finally { setBusy(false) }
  }
  const title = (a) => `${a.sideHustleId?.title || 'Side-hustle'}${isEmployer ? ` — ${a.userId?.name || 'applicant'}` : ''} (${a.applicationStatus.toLowerCase()})`
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div><h1 className="text-2xl font-semibold text-ink-900">Report a Problem</h1><p className="mt-1 text-sm text-ink-muted">Unpaid work, a fake listing, or an unfair decision? Tell the administrators. They review every report and send you the outcome.</p></div>
      {apps.length === 0 ? <Card><p className="text-sm text-ink-muted">You can report a problem once you have an application to report about.</p></Card> : open ? (
        <Card>
          <Field label="Which application is this about?"><Select value={appId} onChange={(e) => setAppId(e.target.value)}>{apps.map((a) => <option key={a._id} value={a._id}>{title(a)}</option>)}</Select></Field>
          <ReportForm busy={busy} onSubmit={send} onCancel={() => setOpen(false)} />
        </Card>
      ) : <Button variant="accent" onClick={() => setOpen(true)}><LuTriangleAlert className="h-4 w-4" /> New report</Button>}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-muted">Your reports</h2>
        {reports.length === 0 ? <p className="text-sm text-ink-muted">You have not sent any reports.</p> : reports.map((d) => (
          <Card key={d._id}>
            <div className="flex flex-wrap items-center gap-2"><Badge tone={TONE[d.status]}>{d.status}</Badge><Badge tone="neutral">{d.category.replace('_', ' ')}</Badge><span className="text-xs text-ink-muted">{new Date(d.createdAt).toLocaleDateString()}{d.sideHustleId?.title ? ` · ${d.sideHustleId.title}` : ''}</span></div>
            <p className="mt-2 whitespace-pre-wrap text-sm text-ink-900">{d.message}</p>
            {d.resolution ? <div className="mt-3 rounded-xl bg-success-100/50 px-3 py-2 text-sm text-ink-900"><span className="text-xs font-semibold uppercase tracking-wide text-success-600">Outcome</span><p className="mt-0.5 whitespace-pre-wrap">{d.resolution}</p></div> : null}
          </Card>
        ))}
      </div>
    </div>
  )
}
export default MyReports
