import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { listAllTransactions } from '../../../services/admin/reviews.service'
import { Card, Badge } from '../../../components/ui/Card'

const peso = (n) => `₱${Number(n || 0).toLocaleString('en-PH')}`
const TONE = { PENDING: 'amber', SUCCESS: 'success', FAILED: 'danger', REFUNDED: 'neutral', REJECTED: 'danger', REQUESTED: 'amber' }
const AdminTransactions = () => {
  const [rows, setRows] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  useEffect(() => { listAllTransactions().then((r) => setRows(r.data?.properties?.transactions || [])).catch((e) => toast.error(e?.response?.data?.message || 'Could not load transactions')).finally(() => setIsLoading(false)) }, [])
  const paid = rows.filter((t) => t.status === 'SUCCESS').reduce((s, t) => s + t.amount, 0)
  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-semibold text-ink-900">Transactions (monitoring)</h1><p className="mt-1 text-sm text-ink-muted">Employers pay workers directly through the platform. You can follow every payment here. Confirmed total: <span className="font-medium text-success-600">{peso(paid)}</span></p></div>
      {isLoading ? <p className="text-sm text-ink-muted">Loading transactions...</p> : rows.length === 0 ? <p className="text-sm text-ink-muted">No transactions yet.</p> : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-ink-faint/15 bg-canvas text-xs uppercase tracking-wide text-ink-muted"><tr><th className="px-5 py-3 font-medium">Reference</th><th className="px-5 py-3 font-medium">Employer</th><th className="px-5 py-3 font-medium">Worker</th><th className="px-5 py-3 font-medium">Job</th><th className="px-5 py-3 font-medium">Amount</th><th className="px-5 py-3 font-medium">Method</th><th className="px-5 py-3 font-medium">Status</th><th className="px-5 py-3 font-medium">Date</th></tr></thead>
            <tbody className="divide-y divide-ink-faint/10">{rows.map((t) => (
              <tr key={t._id}>
                <td className="px-5 py-3 text-xs text-ink-muted">{t.referenceNumber}</td>
                <td className="px-5 py-3 text-ink-900">{t.employerId?.name || '—'}</td>
                <td className="px-5 py-3 text-ink-900">{t.userId?.name || 'Deleted user'}</td>
                <td className="px-5 py-3 text-ink-muted">{t.applicationId?.sideHustleId?.title || '—'}</td>
                <td className="px-5 py-3 font-medium tabular-nums text-ink-900">{peso(t.amount)}</td>
                <td className="px-5 py-3 text-ink-muted">{t.method.replace('MOCK_', 'Simulated ')}</td>
                <td className="px-5 py-3"><Badge tone={TONE[t.status] || 'neutral'}>{t.status}</Badge></td>
                <td className="px-5 py-3 text-ink-muted">{new Date(t.createdAt).toLocaleDateString()}</td>
              </tr>))}</tbody>
          </table>
        </Card>
      )}
    </div>
  )
}
export default AdminTransactions
