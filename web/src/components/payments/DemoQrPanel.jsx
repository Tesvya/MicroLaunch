import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { toast } from 'sonner'
import { LuExternalLink, LuCopy, LuX, LuLoaderCircle } from 'react-icons/lu'
import { checkPayment, cancelPayment } from '../../services/employer/employer.service'
import { Button } from '../ui/Button'

const peso = (n) => `₱${Number(n || 0).toLocaleString('en-PH')}`
const BRAND = { QR_GCASH: 'GCash', QR_MAYA: 'Maya', QR_PAYPAL: 'PayPal' }

/** Shows the QR code for a waiting demo payment and updates by itself the moment the payer approves. */
export const DemoQrPanel = ({ tx, onChange, audience = 'employer' }) => {
  const [img, setImg] = useState('')
  const [busy, setBusy] = useState(false)
  const expires = tx.expiresAt || tx.simulatedGatewayResponse?.expiresAt
  const worker = audience === 'worker'

  useEffect(() => { QRCode.toDataURL(tx.checkoutUrl, { width: 260, margin: 1, errorCorrectionLevel: 'M' }).then(setImg).catch(() => setImg('')) }, [tx.checkoutUrl])

  // Ask the server every 3 seconds whether the payer approved
  useEffect(() => {
    let stop = false
    const tick = async () => {
      try {
        const r = await checkPayment(tx._id)
        const st = r.data?.properties?.transaction?.status
        if (!stop && st && st !== 'PENDING') { toast[st === 'SUCCESS' ? 'success' : 'info'](st === 'SUCCESS' ? `Payment of ${peso(tx.amount)} approved. ${worker ? 'Your earnings were recorded.' : "The worker's earnings were recorded."}` : 'The payment was closed.'); onChange?.() }
      } catch { /* try again next time */ }
    }
    const id = setInterval(tick, 3000)
    return () => { stop = true; clearInterval(id) }
  }, [tx._id])

  const cancel = async () => {
    setBusy(true)
    try { await cancelPayment(tx._id); toast.success(worker ? 'Request withdrawn. You can request again.' : 'Payment cancelled. You can start a new one.'); onChange?.() }
    catch (e) { toast.error(e?.response?.data?.message || 'Could not cancel') } finally { setBusy(false) }
  }
  const copy = async () => { try { await navigator.clipboard.writeText(tx.checkoutUrl); toast.success('Link copied') } catch { toast.error('Could not copy') } }

  return (
    <div className="mt-4 grid gap-5 rounded-xl border border-amber-500/30 bg-amber-100/30 p-4 sm:grid-cols-[auto_1fr]">
      <div className="mx-auto flex flex-col items-center gap-2">
        <div className="rounded-xl bg-white p-2 shadow-sm">{img ? <img src={img} alt={`QR code for payment ${tx.referenceNumber}`} width={220} height={220} /> : <div className="grid h-[220px] w-[220px] place-items-center text-sm text-ink-muted">Making QR…</div>}</div>
        <p className="text-xs text-ink-muted">Scan with a phone camera</p>
      </div>
      <div className="space-y-3">
        <div>
          <p className="text-sm font-semibold text-ink-900">{worker ? `Payment request: ${peso(tx.amount)} via ${BRAND[tx.method] || 'the wallet'} (QR demo)` : `Pay ${peso(tx.amount)} with ${BRAND[tx.method] || 'the wallet'} (QR demo)`}</p>
          {worker
            ? <p className="mt-1 text-sm text-ink-muted">Show this QR code to the employer. They scan it with their phone, check the amount and press <b>Approve payment</b>. This screen updates by itself and your earnings are recorded. <b>Demo only: no real money moves.</b></p>
            : <p className="mt-1 text-sm text-ink-muted">Scan the code with a phone. It opens a payment approval page. Press <b>Approve payment</b> there and this screen updates by itself. <b>Demo only: no real money moves.</b></p>}
        </div>
        <p className="inline-flex items-center gap-2 text-sm text-amber-500"><LuLoaderCircle className="h-4 w-4 animate-spin" /> {worker ? 'Waiting for the employer to approve…' : 'Waiting for the payer to approve…'}</p>
        <p className="text-xs text-ink-muted">Reference {tx.referenceNumber}{expires ? ` · link valid until ${new Date(expires).toLocaleTimeString()}` : ''}</p>
        <div className="flex flex-wrap gap-2">
          {worker ? null : <a href={tx.checkoutUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-3 py-1.5 text-sm font-medium text-ink-900 hover:bg-amber-400"><LuExternalLink className="h-3.5 w-3.5" /> Open approval page here</a>}
          <Button size="sm" variant="ghost" className="border border-ink-faint/30" onClick={copy}><LuCopy className="h-3.5 w-3.5" /> Copy link</Button>
          <Button size="sm" variant="ghost" className="border border-danger-600/30 text-danger-600" isLoading={busy} onClick={cancel}><LuX className="h-3.5 w-3.5" /> {worker ? 'Withdraw request' : 'Cancel payment'}</Button>
        </div>
      </div>
    </div>
  )
}
