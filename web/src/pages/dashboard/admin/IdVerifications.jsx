import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { LuBot } from 'react-icons/lu'
import { listIdVerifications, decideIdVerification, downloadIdFile } from '../../../services/admin/reviews.service'
import { AttachmentList } from '../../../components/applications/AttachmentList'
import { MessageBox } from '../../../components/dashboard/MessageBox'
import { Card, Badge } from '../../../components/ui/Card'
import { Button } from '../../../components/ui/Button'

const TONE = { PENDING: 'amber', APPROVED: 'success', REJECTED: 'danger' }
const DOC = { PWD_ID: 'PWD ID', SENIOR_ID: 'Senior Citizen ID', SCHOOL_ID: 'School ID', OTHER: 'Other document' }
const yes = (b) => (b ? 'found' : 'not found')

const AdminIdVerifications = () => {
  const [filter, setFilter] = useState('PENDING')
  const [items, setItems] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [rejectingId, setRejectingId] = useState(null)
  const load = async () => { try { const r = await listIdVerifications(filter); setItems(r.data?.properties?.verifications || []) } catch (e) { toast.error(e?.response?.data?.message || 'Could not load verifications') } finally { setIsLoading(false) } }
  useEffect(() => { setIsLoading(true); load() }, [filter])
  const decide = async (id, decision, reason) => {
    setBusyId(id)
    try { await decideIdVerification(id, decision, reason); toast.success(decision === 'APPROVED' ? 'ID approved' : 'Rejected and user notified'); setRejectingId(null) }
    catch (e) { toast.error(e?.response?.data?.message || 'Could not save the decision') } finally { await load(); setBusyId(null) }
  }
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-semibold text-ink-900">ID Verification</h1><p className="mt-1 text-sm text-ink-muted">The system reads each uploaded ID automatically and approves clear matches. IDs it cannot confirm wait here for you. You can also revoke an automatic approval. These files are confidential.</p></div>
        <select aria-label="Filter by status" value={filter} onChange={(e) => setFilter(e.target.value)} className="rounded-xl border border-ink-faint/30 bg-surface px-3 py-2 text-sm text-ink-900 outline-none focus:border-ink-900">
          <option value="">All statuses</option><option value="PENDING">Needs review</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option>
        </select>
      </div>
      {isLoading ? <p className="text-sm text-ink-muted">Loading...</p> : items.length === 0 ? <p className="text-sm text-ink-muted">No verifications here.</p> : (
        <div className="space-y-3">{items.map((v) => (
          <Card key={v._id}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-medium text-ink-900">{v.userId?.name || 'Deleted user'} <span className="text-xs font-normal text-ink-muted">{v.userId?.email}</span></p>
                <p className="text-xs text-ink-muted">{DOC[v.documentType] || 'Document'} &middot; submitted {new Date(v.submittedAt).toLocaleString()}</p>
              </div>
              <div className="flex items-center gap-2">{v.autoVerified ? <Badge tone="success"><LuBot className="mr-1 h-3 w-3" />Approved automatically</Badge> : null}<Badge tone={TONE[v.status]}>{v.status}</Badge></div>
            </div>
            {v.ocr ? (
              <div className="mt-3 rounded-xl bg-canvas px-3 py-2 text-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Automatic check</p>
                {v.ocr.ran ? <p className="mt-1 text-ink-900">ID type: {yes(v.ocr.typeMatched)} &middot; Account name: {yes(v.ocr.nameMatched)} &middot; Confidence {Math.round((v.ocr.confidence || 0) * 100)}%</p> : null}
                <p className="mt-0.5 text-ink-muted">{v.ocr.note}</p>
              </div>
            ) : null}
            <div className="mt-4"><AttachmentList attachments={v.files} download={downloadIdFile} /></div>
            {v.rejectionReason ? <p className="mt-3 text-sm text-danger-600">Reason: {v.rejectionReason}</p> : null}
            {(v.status === 'PENDING' || v.status === 'APPROVED') ? (
              rejectingId === v._id ? <MessageBox label={v.status === 'APPROVED' ? 'Reason for revoking this approval (sent to the user)' : 'Reason for rejection (sent to the user)'} placeholder="e.g. The photo is blurry. Please upload a clear photo of the ID." submitLabel={v.status === 'APPROVED' ? 'Revoke and notify' : 'Reject and notify'} tone="danger" busy={busyId === v._id} onSubmit={(m) => decide(v._id, 'REJECTED', m)} onCancel={() => setRejectingId(null)} />
              : <div className="mt-4 flex gap-2">
                  {v.status === 'PENDING' ? <Button size="sm" variant="accent" isLoading={busyId === v._id} onClick={() => decide(v._id, 'APPROVED')}>Approve</Button> : null}
                  <Button size="sm" variant="ghost" className="border border-danger-600/30 text-danger-600" onClick={() => setRejectingId(v._id)}>{v.status === 'APPROVED' ? 'Revoke approval' : 'Reject'}</Button>
                </div>
            ) : null}
          </Card>
        ))}</div>
      )}
    </div>
  )
}
export default AdminIdVerifications
