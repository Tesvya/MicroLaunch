import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { listListingsAdmin, moderateListing } from '../../../services/admin/reviews.service'
import { MessageBox } from '../../../components/dashboard/MessageBox'
import { Card, Badge } from '../../../components/ui/Card'
import { Button } from '../../../components/ui/Button'

const TONE = { ACTIVE: 'success', DRAFT: 'neutral', CLOSED: 'neutral', SUSPENDED: 'danger' }
const peso = (n) => `₱${Number(n || 0).toLocaleString('en-PH')}`
const AdminListings = () => {
  const [items, setItems] = useState([])
  const [filter, setFilter] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [acting, setActing] = useState(null)
  const load = async () => { try { const r = await listListingsAdmin(); setItems(r.data?.properties?.sideHustles || []) } catch (e) { toast.error(e?.response?.data?.message || 'Could not load listings') } finally { setIsLoading(false) } }
  useEffect(() => { load() }, [])
  const act = async (id, action, reason) => {
    setBusyId(id)
    try { await moderateListing(id, action, reason); toast.success(action === 'SUSPEND' ? 'Listing suspended and employer notified' : 'Listing restored'); setActing(null) }
    catch (e) { toast.error(e?.response?.data?.message || 'Could not update the listing') } finally { await load(); setBusyId(null) }
  }
  const shown = filter ? items.filter((s) => s.status === filter) : items
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-semibold text-ink-900">Listing Moderation</h1><p className="mt-1 text-sm text-ink-muted">Employers post their own listings. Suspend any that look fraudulent or exploitative, and restore them after review.</p></div>
        <select aria-label="Filter by status" value={filter} onChange={(e) => setFilter(e.target.value)} className="rounded-xl border border-ink-faint/30 bg-surface px-3 py-2 text-sm text-ink-900 outline-none focus:border-ink-900">
          <option value="">All listings</option>{['ACTIVE', 'CLOSED', 'DRAFT', 'SUSPENDED'].map((s) => <option key={s} value={s}>{s[0] + s.slice(1).toLowerCase()}</option>)}
        </select>
      </div>
      {isLoading ? <p className="text-sm text-ink-muted">Loading listings...</p> : shown.length === 0 ? <p className="text-sm text-ink-muted">No listings here.</p> : (
        <div className="space-y-3">{shown.map((s) => (
          <Card key={s._id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="mb-1 flex flex-wrap items-center gap-2"><h3 className="font-semibold text-ink-900">{s.title}</h3><Badge tone={TONE[s.status] || 'neutral'}>{s.status}</Badge></div>
                <p className="text-sm text-ink-muted">Posted by {s.employerId?.name || 'an admin (legacy)'}{s.employerId?.email ? ` · ${s.employerId.email}` : ''}</p>
                <p className="mt-1 line-clamp-2 text-sm text-ink-900">{s.description}</p>
                <p className="mt-1 text-xs text-ink-muted">{peso(s.payAmountMin)}{s.payAmountMax && s.payAmountMax !== s.payAmountMin ? `–${peso(s.payAmountMax)}` : ''} &middot; {s.workMode.toLowerCase()} &middot; {s.openings ? `${s.approvedCount || 0} of ${s.openings} openings filled` : 'no opening limit'}</p>
                {s.status === 'SUSPENDED' ? <p className="mt-2 text-sm text-danger-600">Reason: {s.moderation?.reason}</p> : null}
              </div>
              {acting?.id !== s._id ? (s.status === 'SUSPENDED'
                ? <Button size="sm" variant="ghost" className="border border-ink-faint/30" onClick={() => setActing({ id: s._id, mode: 'RESTORE' })}>Restore</Button>
                : <Button size="sm" variant="ghost" className="border border-danger-600/30 text-danger-600" onClick={() => setActing({ id: s._id, mode: 'SUSPEND' })}>Suspend</Button>) : null}
            </div>
            {acting?.id === s._id ? <MessageBox label={acting.mode === 'SUSPEND' ? 'Reason for suspending (sent to the employer)' : 'Note about the review (sent to the employer)'} placeholder={acting.mode === 'SUSPEND' ? 'e.g. Reported as asking workers to pay a fee first.' : 'e.g. Reviewed with the employer; the fee was removed.'} submitLabel={acting.mode === 'SUSPEND' ? 'Suspend listing' : 'Restore listing'} tone={acting.mode === 'SUSPEND' ? 'danger' : 'accent'} busy={busyId === s._id} onSubmit={(m) => act(s._id, acting.mode, m)} onCancel={() => setActing(null)} /> : null}
          </Card>
        ))}</div>
      )}
    </div>
  )
}
export default AdminListings
