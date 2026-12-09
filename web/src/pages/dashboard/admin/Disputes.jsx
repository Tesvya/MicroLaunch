import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { listDisputes, resolveDispute } from '../../../services/admin/reviews.service'
import { MessageBox } from '../../../components/dashboard/MessageBox'
import { Card, Badge } from '../../../components/ui/Card'
import { Button } from '../../../components/ui/Button'

const TONE = { OPEN: 'amber', RESOLVED: 'success', DISMISSED: 'neutral' }
const AdminDisputes = () => {
  const [filter, setFilter] = useState('OPEN')
  const [items, setItems] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [acting, setActing] = useState(null)
  const load = async () => { try { const r = await listDisputes(filter); setItems(r.data?.properties?.disputes || []) } catch (e) { toast.error(e?.response?.data?.message || 'Could not load reports') } finally { setIsLoading(false) } }
  useEffect(() => { setIsLoading(true); load() }, [filter])
  const close = async (id, decision, text) => {
    setBusyId(id)
    try { await resolveDispute(id, decision, text); toast.success('Report closed and the reporter was told the outcome'); setActing(null) }
    catch (e) { toast.error(e?.response?.data?.message || 'Could not close the report') } finally { await load(); setBusyId(null) }
  }
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-semibold text-ink-900">Disputes</h1><p className="mt-1 text-sm text-ink-muted">Problems reported by job seekers and employers. Look into each one and tell the reporter what you decided.</p></div>
        <select aria-label="Filter by status" value={filter} onChange={(e) => setFilter(e.target.value)} className="rounded-xl border border-ink-faint/30 bg-surface px-3 py-2 text-sm text-ink-900 outline-none focus:border-ink-900">
          <option value="">All</option><option value="OPEN">Open</option><option value="RESOLVED">Resolved</option><option value="DISMISSED">Dismissed</option>
        </select>
      </div>
      {isLoading ? <p className="text-sm text-ink-muted">Loading...</p> : items.length === 0 ? <p className="text-sm text-ink-muted">No reports here.</p> : (
        <div className="space-y-3">{items.map((d) => (
          <Card key={d._id}>
            <div className="flex flex-wrap items-center gap-2"><Badge tone={TONE[d.status]}>{d.status}</Badge><Badge tone="neutral">{d.category.replace('_', ' ')}</Badge><span className="text-xs text-ink-muted">{new Date(d.createdAt).toLocaleString()}</span></div>
            <p className="mt-2 text-sm text-ink-muted">From <span className="text-ink-900">{d.raisedBy?.name}</span> ({d.raisedByRole.toLowerCase()}){d.againstUserId ? <> about <span className="text-ink-900">{d.againstUserId.name}</span></> : null}{d.sideHustleId?.title ? <> &middot; listing &ldquo;{d.sideHustleId.title}&rdquo; ({d.sideHustleId.status})</> : null}</p>
            <p className="mt-2 whitespace-pre-wrap text-sm text-ink-900">{d.message}</p>
            {d.resolution ? <p className="mt-3 text-sm text-ink-900"><span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Outcome: </span>{d.resolution}</p> : null}
            {d.status === 'OPEN' ? (acting?.id === d._id
              ? <MessageBox label="Outcome (sent to the person who reported it)" placeholder="e.g. We contacted both sides and the original scope stands." submitLabel={acting.mode === 'RESOLVED' ? 'Mark resolved' : 'Dismiss report'} tone={acting.mode === 'RESOLVED' ? 'accent' : 'danger'} busy={busyId === d._id} onSubmit={(m) => close(d._id, acting.mode, m)} onCancel={() => setActing(null)} />
              : <div className="mt-4 flex gap-2"><Button size="sm" variant="accent" onClick={() => setActing({ id: d._id, mode: 'RESOLVED' })}>Resolve</Button><Button size="sm" variant="ghost" className="border border-ink-faint/30" onClick={() => setActing({ id: d._id, mode: 'DISMISSED' })}>Dismiss</Button></div>) : null}
          </Card>
        ))}</div>
      )}
    </div>
  )
}
export default AdminDisputes
