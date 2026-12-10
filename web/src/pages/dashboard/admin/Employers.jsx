import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { listEmployers, decideEmployer } from '../../../services/admin/reviews.service'
import { downloadEmployerFile } from '../../../services/employer/employer.service'
import { AttachmentList } from '../../../components/applications/AttachmentList'
import { MessageBox } from '../../../components/dashboard/MessageBox'
import { Card, Badge } from '../../../components/ui/Card'
import { Avatar, Section, InfoGrid, Quote } from '../../../components/ui/Detail'
import { LuPaperclip } from 'react-icons/lu'
import { Button } from '../../../components/ui/Button'

const TONE = { PENDING: 'amber', APPROVED: 'success', REJECTED: 'danger' }
const AdminEmployers = () => {
  const [filter, setFilter] = useState('PENDING')
  const [items, setItems] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [acting, setActing] = useState(null) // { id, mode }
  const load = async () => { try { const r = await listEmployers(filter); setItems(r.data?.properties?.employers || []) } catch (e) { toast.error(e?.response?.data?.message || 'Could not load employers') } finally { setIsLoading(false) } }
  useEffect(() => { setIsLoading(true); load() }, [filter])
  const decide = async (id, decision, reason) => {
    setBusyId(id)
    try { await decideEmployer(id, decision, reason); toast.success(decision === 'APPROVED' ? 'Employer verified' : 'Rejected and employer notified'); setActing(null) }
    catch (e) { toast.error(e?.response?.data?.message || 'Could not save the decision') } finally { await load(); setBusyId(null) }
  }
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-semibold text-ink-900">Employer Verification</h1><p className="mt-1 text-sm text-ink-muted">Check each business&rsquo;s documents before it can post listings. This protects job seekers from fake employers.</p></div>
        <select aria-label="Filter by status" value={filter} onChange={(e) => setFilter(e.target.value)} className="rounded-xl border border-ink-faint/30 bg-surface px-3 py-2 text-sm text-ink-900 outline-none focus:border-ink-900">
          <option value="">All statuses</option><option value="PENDING">Pending</option><option value="APPROVED">Verified</option><option value="REJECTED">Rejected</option>
        </select>
      </div>
      {isLoading ? <p className="text-sm text-ink-muted">Loading...</p> : items.length === 0 ? <p className="text-sm text-ink-muted">No employers here.</p> : (
        <div className="space-y-4">{items.map((e) => (
          <Card key={e._id} className="space-y-5">
            <div className="flex flex-wrap items-center gap-4">
              <Avatar name={e.businessName} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink-900">{e.businessName}</p>
                <p className="text-sm text-ink-muted">{e.businessType || 'Business type not given'}</p>
              </div>
              <Badge tone={TONE[e.verificationStatus]}>{e.verificationStatus === 'APPROVED' ? 'VERIFIED' : e.verificationStatus}</Badge>
            </div>
            <div className="grid gap-5 lg:grid-cols-5">
              <div className="space-y-5 lg:col-span-2">
                <InfoGrid cols={1} items={[
                  { label: 'Account holder', value: e.userId?.name }, { label: 'Email', value: e.userId?.email },
                  { label: 'Contact number', value: e.contactNumber }, { label: 'Address', value: e.address },
                  { label: 'Submitted', value: new Date(e.submittedAt).toLocaleString() }
                ]} />
                {e.description ? <Section title="About the business"><Quote>{e.description}</Quote></Section> : null}
                {e.rejectionReason ? <Quote tone="danger" title="Reason given">{e.rejectionReason}</Quote> : null}
              </div>
              <div className="lg:col-span-3"><Section title="Proof of legitimacy (click to preview)" icon={LuPaperclip}><AttachmentList attachments={e.files} download={downloadEmployerFile} /></Section></div>
            </div>
            {e.verificationStatus === 'PENDING' ? (
              acting?.id === e._id && acting.mode === 'approve' ? <MessageBox label="Note to the employer (what you checked)" placeholder="e.g. Business permit matches the business name." submitLabel="Verify employer" busy={busyId === e._id} onSubmit={(m) => decide(e._id, 'APPROVED', m)} onCancel={() => setActing(null)} />
              : acting?.id === e._id ? <MessageBox label="Reason for rejection (sent to the employer)" placeholder="e.g. The permit photo is unreadable. Please upload a clearer copy." submitLabel="Reject and notify" tone="danger" busy={busyId === e._id} onSubmit={(m) => decide(e._id, 'REJECTED', m)} onCancel={() => setActing(null)} />
              : <div className="mt-4 flex gap-2"><Button size="sm" variant="accent" onClick={() => setActing({ id: e._id, mode: 'approve' })}>Verify</Button><Button size="sm" variant="ghost" className="border border-danger-600/30 text-danger-600" onClick={() => setActing({ id: e._id, mode: 'reject' })}>Reject</Button></div>
            ) : null}
          </Card>
        ))}</div>
      )}
    </div>
  )
}
export default AdminEmployers
