import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { LuExternalLink, LuRefreshCw, LuReceipt } from 'react-icons/lu'
import { listEmployerPayments, checkPayment, cancelPayment } from '../../../services/employer/employer.service'
import { Card, Badge } from '../../../components/ui/Card'
import { Button } from '../../../components/ui/Button'
import { DemoQrPanel } from '../../../components/payments/DemoQrPanel'
import { QrPayPanel } from '../../../components/payments/QrPayPanel'

const peso = (n) => `₱${Number(n || 0).toLocaleString('en-PH')}`
const STATUS = { PENDING: { label: 'Waiting for payment', tone: 'amber' }, SUCCESS: { label: 'Paid and confirmed', tone: 'success' }, FAILED: { label: 'Failed', tone: 'danger' }, REFUNDED: { label: 'Refunded', tone: 'neutral' } }

const EmployerPayments = () => {
  const [params, setParams] = useSearchParams()
  const [rows, setRows] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const load = async () => { try { const r = await listEmployerPayments(); setRows(r.data?.properties?.transactions || []) } catch (e) { toast.error(e?.response?.data?.message || 'Could not load payments') } finally { setIsLoading(false) } }
  useEffect(() => { load() }, [])
  useEffect(() => { const id = setInterval(() => { if (rows.some((t) => t.status === 'PENDING' && t.requestedBy === 'WORKER')) load() }, 4000); return () => clearInterval(id) }, [rows])
  // PayPal sends the employer back here after checkout
  useEffect(() => {
    const result = params.get('paypal'); if (!result) return
    toast[result === 'success' ? 'success' : 'info'](result === 'success' ? 'Returned from PayPal. The payment status is shown below.' : 'PayPal checkout was cancelled. You can start the payment again from Applicants & Work.')
    setParams({}, { replace: true })
  }, [])
  const check = async (id) => {
    setBusyId(id)
    try { const r = await checkPayment(id); const ok = r.data?.properties?.transaction?.status === 'SUCCESS'; toast[ok ? 'success' : 'info'](ok ? 'Payment confirmed' : 'Still waiting at the payment provider'); await load() }
    catch (e) { toast.error(e?.response?.data?.message || 'Could not check status') } finally { setBusyId(null) }
  }
  const decline = async (id) => {
    setBusyId(id)
    try { await cancelPayment(id); toast.success('Request declined. The worker was told.'); await load() }
    catch (e) { toast.error(e?.response?.data?.message || 'Could not decline') } finally { setBusyId(null) }
  }
  const cancelPay = async (id) => {
    setBusyId(id)
    try { const r = await cancelPayment(id); toast.success(r.data?.message || 'Payment cancelled'); await load() }
    catch (e) { toast.error(e?.response?.data?.message || 'Could not cancel the payment'); await load() } finally { setBusyId(null) }
  }
  const total = rows.filter((t) => t.status === 'SUCCESS').reduce((s, t) => s + t.amount, 0)
  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-semibold text-ink-900">Payments</h1><p className="mt-1 text-sm text-ink-muted">Payments you started. The system tracks each one and confirms it. Total paid: <span className="font-medium text-success-600">{peso(total)}</span></p></div>
      {isLoading ? <p className="text-sm text-ink-muted">Loading payments...</p> : rows.length === 0 ? (
        <Card className="text-center"><LuReceipt className="mx-auto mb-3 h-8 w-8 text-ink-faint" /><p className="text-sm text-ink-muted">No payments yet. Verify a worker&rsquo;s finished work under Applicants &amp; Work, then pay them.</p></Card>
      ) : <div className="space-y-3">{rows.map((t) => {
        const st = STATUS[t.status] || { label: t.status, tone: 'neutral' }
        return (
          <Card key={t._id}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2"><p className="font-semibold tabular-nums text-ink-900">{peso(t.amount)}</p><Badge tone={st.tone}>{st.label}</Badge><Badge tone="neutral">{t.provider === 'WORKER_QR' ? `${t.method.replace('QR_', '')} QR` : t.provider === 'DEMO_QR' ? `${t.method.replace('QR_', '')} (QR demo)` : t.method.replace('MOCK_', 'Simulated ')}</Badge></div>
                <p className="mt-1 text-sm text-ink-900">{t.userId?.name || 'Deleted user'} &middot; {t.applicationId?.sideHustleId?.title || 'Side-hustle'}</p>
                <p className="mt-1 text-xs text-ink-muted">{t.referenceNumber} &middot; {new Date(t.createdAt).toLocaleString()}{t.completedAt ? ` · ${t.status === 'FAILED' ? 'closed' : 'confirmed'} ${new Date(t.completedAt).toLocaleString()}` : ''}</p>
                {t.status === 'PENDING' && t.provider === 'PAYPAL' ? <p className="mt-1 text-xs text-ink-muted">PayPal keeps you logged in on this browser. To pay with a different PayPal account, cancel this payment, then start it again in a private window.</p> : null}
              </div>
              {t.status === 'PENDING' && t.provider !== 'DEMO_QR' && t.provider !== 'WORKER_QR' ? (
                <div className="flex gap-2">
                  {t.checkoutUrl ? <a href={t.checkoutUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-3 py-1.5 text-sm font-medium text-ink-900 hover:bg-amber-400"><LuExternalLink className="h-3.5 w-3.5" /> Pay now</a> : null}
                  <Button size="sm" variant="ghost" className="border border-ink-faint/30" isLoading={busyId === t._id} onClick={() => check(t._id)}><LuRefreshCw className="h-3.5 w-3.5" /> Check status</Button>
                  {t.provider === 'PAYPAL' ? <Button size="sm" variant="ghost" className="border border-danger-600/30 text-danger-600" disabled={busyId === t._id} onClick={() => cancelPay(t._id)}>Cancel payment</Button> : null}
                </div>
              ) : null}
            </div>
          {t.status === 'PENDING' && t.provider === 'WORKER_QR' ? <QrPayPanel tx={t} onChange={load} /> : t.status === 'PENDING' && t.provider === 'DEMO_QR' && t.requestedBy === 'WORKER' ? (
            <div className="mt-4 space-y-3 rounded-xl border border-amber-500/30 bg-amber-100/30 p-4">
              <p className="text-sm text-ink-900"><b>{t.userId?.name}</b> asked to be paid <b>{peso(t.amount)}</b> for this verified work. Scan the QR code on their screen with your phone, check the amount and press <b>Approve payment</b>. <span className="text-ink-muted">Demo only: no real money moves.</span></p>
              <div className="flex flex-wrap gap-2">
                <a href={t.checkoutUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-3 py-1.5 text-sm font-medium text-ink-900 hover:bg-amber-400"><LuExternalLink className="h-3.5 w-3.5" /> Open approval page here</a>
                <Button size="sm" variant="ghost" className="border border-danger-600/30 text-danger-600" isLoading={busyId === t._id} onClick={() => decline(t._id)}>Decline request</Button>
              </div>
            </div>
          ) : t.status === 'PENDING' && t.provider === 'DEMO_QR' ? <DemoQrPanel tx={t} onChange={load} /> : null}
          </Card>
        )
      })}</div>}
    </div>
  )
}
export default EmployerPayments
