import { useEffect, useState } from 'react'
import { disabilityLabel } from '../../../shared/accessibility'
import { toast } from 'sonner'
import { LuBot, LuPaperclip } from 'react-icons/lu'
import { listIdVerifications, decideIdVerification, downloadIdFile } from '../../../services/admin/reviews.service'
import { AttachmentList } from '../../../components/applications/AttachmentList'
import { MessageBox } from '../../../components/dashboard/MessageBox'
import { Card, Badge } from '../../../components/ui/Card'
import { Avatar, Section, InfoGrid, Quote, CheckLine } from '../../../components/ui/Detail'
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
        <div className="space-y-4">{items.map((v) => (
          <Card key={v._id} className="space-y-5">
            <div className="flex flex-wrap items-center gap-4">
              <Avatar name={v.userId?.name} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink-900">{v.userId?.name || 'Deleted user'}</p>
                <p className="text-sm text-ink-muted">{v.userId?.email}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">{v.autoVerified ? <Badge tone="success"><LuBot className="mr-1 h-3 w-3" />Approved automatically</Badge> : null}<Badge tone={TONE[v.status]}>{v.status}</Badge></div>
            </div>
            <div className="grid gap-5 lg:grid-cols-5">
              <div className="space-y-5 lg:col-span-2">
                <InfoGrid cols={1} items={[{ label: 'Document type', value: DOC[v.documentType] || 'Document' }, ...(v.documentType === 'PWD_ID' ? [{ label: 'Declared disability', value: ((v.disabilityTypes || []).map(disabilityLabel).join(', ') || 'None given') + ({ ID_SCAN: ' (read from the ID by the scan)', USER: ' (chosen by the person)', ADMIN: ' (set by an admin)' }[v.typeSource] || '') }] : []), { label: 'Submitted', value: new Date(v.submittedAt).toLocaleString() }, v.decidedAt ? { label: v.status === 'REJECTED' ? 'Rejected' : 'Decided', value: new Date(v.decidedAt).toLocaleString() } : { label: '', value: '' }]} />
                {v.ocr ? (
                  <Section title="Automatic check" icon={LuBot}>
                    <div className="rounded-xl border border-ink-faint/20 bg-canvas p-3">
                      {v.ocr.ran ? (
                        <ul className="space-y-1.5">
                          <CheckLine ok={!!v.ocr.typeMatched}>ID type {yes(v.ocr.typeMatched)} on the document</CheckLine>
                          <CheckLine ok={!!v.ocr.nameMatched}>Account name {yes(v.ocr.nameMatched)} on the document</CheckLine>
                          <li className="pt-1 text-xs text-ink-muted">Reading confidence {Math.round((v.ocr.confidence || 0) * 100)}%</li>
                        </ul>
                      ) : null}
                      <p className={`text-sm text-ink-muted ${v.ocr.ran ? 'mt-2 border-t border-ink-faint/15 pt-2' : ''}`}>{v.ocr.note}</p>
                    </div>
                  </Section>
                ) : null}
                {v.rejectionReason ? <Quote tone="danger" title="Reason given">{v.rejectionReason}</Quote> : null}
              </div>
              <div className="lg:col-span-3"><Section title="Submitted files (click to preview)" icon={LuPaperclip}><AttachmentList attachments={v.files} download={downloadIdFile} /></Section></div>
            </div>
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
