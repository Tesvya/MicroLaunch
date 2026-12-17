import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { listAllPayouts, retryPayout, refreshPayout } from '../../../services/payments.service'
import { Card, Badge } from '../../../components/ui/Card'
import { Button } from '../../../components/ui/Button'

const peso = (n) => `₱${Number(n || 0).toLocaleString('en-PH')}`
const TONE = { WAITING: 'amber', PENDING: 'amber', PROCESSING: 'amber', SENT: 'success', FAILED: 'danger' }
const LABEL = { WAITING: 'Waiting for account', PENDING: 'Queued', PROCESSING: 'On its way', SENT: 'Sent', FAILED: 'Failed' }
const FILTERS = [['', 'All'], ['FAILED', 'Failed'], ['WAITING', 'Waiting'], ['PROCESSING', 'On its way'], ['SENT', 'Sent']]

/** Admin monitoring of the money MICROLAUNCH sends on to workers after employers pay. */
const AdminPayouts = () => {
  const [rows, setRows] = useState([])
  const [totals, setTotals] = useState({ sent: 0, open: 0, failed: 0 })
  const [status, setStatus] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [busyId, setBusyId] = useState('')

  const load = useCallback(async () => {
    try { const p = (await listAllPayouts(status)).data?.properties; setRows(p?.payouts || []); setTotals(p?.totals || { sent: 0, open: 0, failed: 0 }) }
    catch (e) { toast.error(e?.response?.data?.message || 'Could not load payouts') } finally { setIsLoading(false) }
  }, [status])
  useEffect(() => { setIsLoading(true); load() }, [load])

  const act = async (fn, id, done) => {
    setBusyId(id)
    try { await fn(id); toast.success(done); await load() }
    catch (e) { toast.error(e?.response?.data?.message || 'That did not work') } finally { setBusyId('') }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-ink-900">Payouts (monitoring)</h1>
        <p className="mt-1 text-sm text-ink-muted">After an employer pays through PayPal, GCash or Maya, MICROLAUNCH sends the money on to the worker. Follow each payout here and retry any that failed. Sent: <span className="font-medium text-success-600">{peso(totals.sent)}</span> · On its way or waiting: <span className="font-medium text-ink-900">{peso(totals.open)}</span> · Failed: <span className="font-medium text-danger-600">{peso(totals.failed)}</span></p>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
        {FILTERS.map(([v, l]) => <Button key={v || 'all'} size="sm" variant={status === v ? 'accent' : 'ghost'} className={status === v ? '' : 'border border-ink-faint/25'} onClick={() => setStatus(v)}>{l}</Button>)}
      </div>
      {isLoading ? <p className="text-sm text-ink-muted">Loading payouts...</p> : rows.length === 0 ? <p className="text-sm text-ink-muted">No payouts yet. They appear here once an employer's PayPal, GCash or Maya payment is confirmed.</p> : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-ink-faint/15 bg-canvas text-xs uppercase tracking-wide text-ink-muted"><tr><th className="px-5 py-3 font-medium">Reference</th><th className="px-5 py-3 font-medium">Worker</th><th className="px-5 py-3 font-medium">Send to</th><th className="px-5 py-3 font-medium">Amount</th><th className="px-5 py-3 font-medium">Status</th><th className="px-5 py-3 font-medium">Date</th><th className="px-5 py-3 font-medium"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody className="divide-y divide-ink-faint/10">{rows.map((p) => (
              <tr key={p._id}>
                <td className="px-5 py-3 text-xs text-ink-muted">{p.referenceNumber}</td>
                <td className="px-5 py-3 text-ink-900">{p.workerName}<span className="block text-xs text-ink-muted">from {p.employerName || '—'}</span></td>
                <td className="px-5 py-3 text-ink-muted">{p.providerLabel ? <>{p.providerLabel}<span className="block text-xs">{p.accountName} · {p.destination}</span></> : 'No payout account yet'}</td>
                <td className="px-5 py-3 font-medium tabular-nums text-ink-900">{peso(p.amount)}</td>
                <td className="px-5 py-3"><Badge tone={TONE[p.status] || 'neutral'}>{LABEL[p.status] || p.status}</Badge>{p.mode === 'SIMULATED' ? <span className="mt-1 block text-xs text-ink-muted">Test mode (simulated)</span> : null}{p.failureReason ? <span className="mt-1 block max-w-[16rem] text-xs text-danger-600">{p.failureReason}</span> : null}</td>
                <td className="px-5 py-3 text-ink-muted">{new Date(p.createdAt).toLocaleDateString()}</td>
                <td className="px-5 py-3">
                  {p.status === 'FAILED' || (p.status === 'WAITING' && p.providerLabel) ? <Button size="sm" variant="accent" isLoading={busyId === p._id} onClick={() => act(retryPayout, p._id, 'Payout retried')}>Retry</Button> : null}
                  {p.status === 'PROCESSING' ? <Button size="sm" variant="ghost" className="border border-ink-faint/25" isLoading={busyId === p._id} onClick={() => act(refreshPayout, p._id, 'Status updated')}>Check status</Button> : null}
                </td>
              </tr>))}</tbody>
          </table>
        </Card>
      )}
    </div>
  )
}
export default AdminPayouts
