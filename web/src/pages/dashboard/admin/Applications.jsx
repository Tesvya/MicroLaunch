import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { listAllApplications } from '../../../services/admin/reviews.service'
import { Card, Badge } from '../../../components/ui/Card'
import { Avatar } from '../../../components/ui/Detail'

const TONE = { PENDING: 'amber', APPROVED: 'success', SUBMITTED: 'amber', COMPLETED: 'success', REJECTED: 'danger', CANCELLED: 'neutral' }
const AdminApplications = () => {
  const [apps, setApps] = useState([])
  const [filter, setFilter] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  useEffect(() => {
    setIsLoading(true)
    listAllApplications(filter).then((r) => setApps(r.data?.properties?.applications || [])).catch((e) => toast.error(e?.response?.data?.message || 'Could not load applications')).finally(() => setIsLoading(false))
  }, [filter])
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-semibold text-ink-900">Applications (monitoring)</h1><p className="mt-1 text-sm text-ink-muted">Employers decide on their applicants. You can see everything here to spot problems, but you do not approve or reject.</p></div>
        <select aria-label="Filter by status" value={filter} onChange={(e) => setFilter(e.target.value)} className="rounded-xl border border-ink-faint/30 bg-surface px-3 py-2 text-sm text-ink-900 outline-none focus:border-ink-900">
          <option value="">All statuses</option>{Object.keys(TONE).map((s) => <option key={s} value={s}>{s[0] + s.slice(1).toLowerCase()}</option>)}
        </select>
      </div>
      {isLoading ? <p className="text-sm text-ink-muted">Loading applications...</p> : apps.length === 0 ? <p className="text-sm text-ink-muted">No applications found.</p> : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-ink-faint/15 bg-canvas text-xs uppercase tracking-wide text-ink-muted"><tr><th className="px-5 py-3 font-medium">Applicant</th><th className="px-5 py-3 font-medium">Listing</th><th className="px-5 py-3 font-medium">Employer</th><th className="px-5 py-3 font-medium">Status</th><th className="px-5 py-3 font-medium">Payment</th><th className="px-5 py-3 font-medium">Applied</th></tr></thead>
            <tbody className="divide-y divide-ink-faint/10">{apps.map((a) => (
              <tr key={a._id}>
                <td className="px-5 py-3"><div className="flex items-center gap-3"><Avatar name={a.userId?.name} /><div><p className="font-medium text-ink-900">{a.userId?.name}</p><p className="text-xs text-ink-muted">{a.userId?.email}</p></div></div></td>
                <td className="px-5 py-3 text-ink-900">{a.sideHustleId?.title}</td>
                <td className="px-5 py-3 text-ink-muted">{a.sideHustleId?.employerId?.name || '—'}</td>
                <td className="px-5 py-3"><Badge tone={TONE[a.applicationStatus]}>{a.applicationStatus}</Badge></td>
                <td className="px-5 py-3 text-ink-muted">{a.payment ? `${a.payment.status === 'SUCCESS' ? 'Paid' : a.payment.status.toLowerCase()} ₱${a.payment.amount}` : '—'}</td>
                <td className="px-5 py-3 text-ink-muted">{new Date(a.applicationDate).toLocaleDateString()}</td>
              </tr>))}</tbody>
          </table>
        </Card>
      )}
    </div>
  )
}
export default AdminApplications
