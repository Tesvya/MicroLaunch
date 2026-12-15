import { useState } from 'react'
import { toast } from 'sonner'
import { LuCheck, LuX } from 'react-icons/lu'
import { confirmQrPayment, cancelPayment } from '../../services/employer/employer.service'
import { fetchPaymentQrImage } from '../../services/payments.service'
import { QrImage } from './QrImage'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'

const peso = (n) => `₱${Number(n || 0).toLocaleString('en-PH')}`
const BRAND = { QR_GCASH: 'GCash', QR_MAYA: 'Maya', QR_PAYPAL: 'PayPal', QR_OTHER: 'their wallet or bank app' }

/** Employer view: the worker's own QR code. Scan it with your wallet app, send the amount, then confirm here. */
export const QrPayPanel = ({ tx, onChange }) => {
  const [ref, setRef] = useState('')
  const [busy, setBusy] = useState(false)
  const worker = tx.userId?.name || 'the worker'
  const confirm = async () => {
    setBusy(true)
    try { await confirmQrPayment(tx._id, ref.trim()); toast.success(`Payment of ${peso(tx.amount)} recorded. ${worker}'s earnings were added.`); onChange?.() }
    catch (e) { toast.error(e?.response?.data?.message || 'Could not confirm the payment') } finally { setBusy(false) }
  }
  const cancel = async () => {
    setBusy(true)
    try { await cancelPayment(tx._id); toast.success(tx.requestedBy === 'WORKER' ? 'Request declined' : 'Payment cancelled'); onChange?.() }
    catch (e) { toast.error(e?.response?.data?.message || 'Could not cancel') } finally { setBusy(false) }
  }
  return (
    <div className="mt-4 grid gap-5 rounded-xl border border-amber-500/30 bg-amber-100/30 p-4 sm:grid-cols-[auto_1fr]">
      <div className="mx-auto flex flex-col items-center gap-2">
        <div className="rounded-xl bg-white p-2 shadow-sm"><QrImage load={() => fetchPaymentQrImage(tx._id)} version={tx._id} alt={`${worker}'s payment QR code`} width={240} height={240} className="h-60 w-60 object-contain" /></div>
        <p className="text-xs text-ink-muted">{worker}&apos;s {BRAND[tx.method] || 'wallet'} QR</p>
      </div>
      <div className="space-y-3">
        <div>
          <p className="text-sm font-semibold text-ink-900">{tx.requestedBy === 'WORKER' ? `${worker} asked to be paid ${peso(tx.amount)}` : `Pay ${worker} ${peso(tx.amount)}`}</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-ink-muted">
            <li>Open {BRAND[tx.method] || 'your wallet'} on your phone and scan this QR code.</li>
            <li>Send exactly <b className="text-ink-900">{peso(tx.amount)}</b>.</li>
            <li>Come back here and press <b className="text-ink-900">I sent the payment</b>. Their earnings are then recorded automatically.</li>
          </ol>
        </div>
        <div className="max-w-sm"><label className="text-sm font-medium text-ink-900" htmlFor={`ref-${tx._id}`}>Wallet reference number (optional)</label><Input id={`ref-${tx._id}`} value={ref} maxLength={60} onChange={(e) => setRef(e.target.value)} placeholder="From your wallet's receipt" /></div>
        <p className="text-xs text-ink-muted">Reference {tx.referenceNumber}. Money goes straight from your wallet to theirs. MICROLAUNCH does not hold it.</p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="accent" isLoading={busy} onClick={confirm}><LuCheck className="h-3.5 w-3.5" /> I sent the payment</Button>
          <Button size="sm" variant="ghost" className="border border-danger-600/30 text-danger-600" disabled={busy} onClick={cancel}><LuX className="h-3.5 w-3.5" /> {tx.requestedBy === 'WORKER' ? 'Decline request' : 'Cancel payment'}</Button>
        </div>
      </div>
    </div>
  )
}
