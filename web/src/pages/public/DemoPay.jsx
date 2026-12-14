import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { LuCircleCheck, LuCircleX, LuClock, LuShieldAlert } from 'react-icons/lu'
import { getDemoPayment, confirmDemoPayment, declineDemoPayment } from '../../services/payments.service'

const peso = (n) => `₱${Number(n || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`

/** The page a phone opens after scanning the QR code. Deliberately plain and clearly labelled as a demonstration. */
const DemoPay = () => {
  const { token } = useParams()
  const [p, setP] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const load = () => getDemoPayment(token).then((r) => setP(r.data?.properties?.payment)).catch((e) => setError(e?.response?.data?.message || 'This payment link is not valid.'))
  useEffect(() => { load() }, [token])
  const act = async (fn) => { setBusy(true); setError(''); try { await fn(token) } catch (e) { setError(e?.response?.data?.message || 'Something went wrong') } finally { await load(); setBusy(false) } }

  const status = p?.status
  return (
    <div className="grid min-h-screen place-items-center bg-canvas px-4 py-8">
      <div className="w-full max-w-sm overflow-hidden rounded-3xl border border-ink-faint/20 bg-surface shadow-lg">
        <div className="flex items-center gap-2 bg-amber-100 px-5 py-3 text-xs font-medium text-ink-900"><LuShieldAlert className="h-4 w-4 shrink-0" /> DEMONSTRATION ONLY. No real money moves.</div>
        <div className="space-y-5 p-6">
          {!p && !error ? <p className="py-10 text-center text-sm text-ink-muted">Loading payment…</p> : null}
          {error && !p ? <div className="py-8 text-center"><LuCircleX className="mx-auto h-10 w-10 text-danger-600" /><p className="mt-3 text-sm text-ink-900">{error}</p></div> : null}
          {p ? (<>
            <div className="text-center">
              <p className="text-xs uppercase tracking-wide text-ink-muted">{p.requestedBy === 'WORKER' ? `Payment request via ${p.brand} (demo)` : `Pay with ${p.brand} (demo)`}</p>
              {p.requestedBy === 'WORKER' && status === 'PENDING' ? <p className="mt-2 text-sm text-ink-muted">{p.payee} is asking to be paid for work you verified. Check the amount before approving.</p> : null}
              <p className="mt-2 text-4xl font-semibold tabular-nums text-ink-900">{peso(p.amount)}</p>
            </div>
            <dl className="space-y-2 rounded-2xl bg-canvas p-4 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-ink-muted">From</dt><dd className="text-right font-medium text-ink-900">{p.payer}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-ink-muted">To</dt><dd className="text-right font-medium text-ink-900">{p.payee}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-ink-muted">Reference</dt><dd className="text-right font-mono text-xs text-ink-900">{p.referenceNumber}</dd></div>
            </dl>
            {status === 'PENDING' ? (<>
              {error ? <p role="alert" className="text-center text-sm text-danger-600">{error}</p> : null}
              <button disabled={busy} onClick={() => act(confirmDemoPayment)} className="w-full rounded-2xl bg-amber-500 py-3.5 text-base font-semibold text-ink-900 transition-colors hover:bg-amber-400 disabled:opacity-60">{busy ? 'Working…' : 'Approve payment'}</button>
              <button disabled={busy} onClick={() => act(declineDemoPayment)} className="w-full rounded-2xl border border-ink-faint/30 py-3 text-sm font-medium text-ink-muted hover:border-ink-900/40 disabled:opacity-60">Decline</button>
              <p className="text-center text-xs text-ink-muted">Link valid until {new Date(p.expiresAt).toLocaleTimeString()}</p>
            </>) : null}
            {status === 'SUCCESS' ? <div className="py-2 text-center"><LuCircleCheck className="mx-auto h-12 w-12 text-success-600" /><p className="mt-3 text-lg font-semibold text-ink-900">Payment approved</p><p className="mt-1 text-sm text-ink-muted">{p.completedAt ? new Date(p.completedAt).toLocaleString() : ''}</p><p className="mt-3 text-sm text-ink-muted">The worker&rsquo;s earnings were recorded automatically. You can close this page.</p></div> : null}
            {status === 'FAILED' ? <div className="py-2 text-center"><LuCircleX className="mx-auto h-12 w-12 text-danger-600" /><p className="mt-3 text-lg font-semibold text-ink-900">Payment not completed</p><p className="mt-1 text-sm text-ink-muted">It was declined or cancelled. The employer can start a new one.</p></div> : null}
            {status === 'EXPIRED' ? <div className="py-2 text-center"><LuClock className="mx-auto h-12 w-12 text-amber-500" /><p className="mt-3 text-lg font-semibold text-ink-900">This link expired</p><p className="mt-1 text-sm text-ink-muted">Ask the employer to start a new payment.</p></div> : null}
          </>) : null}
        </div>
      </div>
    </div>
  )
}
export default DemoPay
