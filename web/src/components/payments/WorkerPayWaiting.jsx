import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { LuLoaderCircle, LuX } from 'react-icons/lu'
import { checkPayment, cancelPayment } from '../../services/employer/employer.service'
import { Button } from '../ui/Button'

const peso = (n) => `₱${Number(n || 0).toLocaleString('en-PH')}`

/** Worker view while the employer pays their QR code. Updates by itself when the payment is confirmed. */
export const WorkerPayWaiting = ({ tx, onChange }) => {
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let stop = false
    const id = setInterval(async () => {
      try {
        const st = (await checkPayment(tx._id)).data?.properties?.transaction?.status
        if (!stop && st && st !== 'PENDING') { toast[st === 'SUCCESS' ? 'success' : 'info'](st === 'SUCCESS' ? `You were paid ${peso(tx.amount)}. It is in your income.` : 'The payment request was closed.'); onChange?.() }
      } catch { /* try again */ }
    }, 4000)
    return () => { stop = true; clearInterval(id) }
  }, [tx._id])
  const withdraw = async () => {
    setBusy(true)
    try { await cancelPayment(tx._id); toast.success('Request withdrawn. You can request again.'); onChange?.() }
    catch (e) { toast.error(e?.response?.data?.message || 'Could not withdraw') } finally { setBusy(false) }
  }
  return (
    <div className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-100/30 p-4 text-sm">
      <p className="font-semibold text-ink-900">Payment of {peso(tx.amount)} requested</p>
      <p className="text-ink-muted">The employer was notified. They scan your payment QR code with their wallet app, send {peso(tx.amount)} and confirm. This updates by itself and your earnings are recorded. Check your wallet for the money.</p>
      <p className="inline-flex items-center gap-2 text-amber-500"><LuLoaderCircle className="h-4 w-4 animate-spin" /> Waiting for the employer…</p>
      <p className="text-xs text-ink-muted">Reference {tx.referenceNumber}</p>
      <Button size="sm" variant="ghost" className="border border-danger-600/30 text-danger-600" isLoading={busy} onClick={withdraw}><LuX className="h-3.5 w-3.5" /> Withdraw request</Button>
    </div>
  )
}
