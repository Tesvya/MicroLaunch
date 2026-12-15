import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { getMyPaymentQr, saveMyPaymentQr, deleteMyPaymentQr, fetchMyPaymentQrImage } from '../../services/payments.service'
import { QrImage } from './QrImage'
import { Button } from '../ui/Button'
import { Field, Select, Input } from '../ui/Input'

const PROVIDERS = [['GCASH', 'GCash'], ['MAYA', 'Maya'], ['PAYPAL', 'PayPal'], ['OTHER', 'Other wallet or bank']]

/** The worker uploads their own "receive money" QR once. Employers scan it to pay them. */
export const PaymentQrCard = () => {
  const [qr, setQr] = useState(undefined) // undefined = loading, null = none
  const [provider, setProvider] = useState('GCASH')
  const [accountName, setAccountName] = useState('')
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const input = useRef(null)

  const load = async () => {
    try {
      const q = (await getMyPaymentQr()).data?.properties?.paymentQr || null
      setQr(q); if (q) { setProvider(q.provider); setAccountName(q.accountName || '') }
    } catch { setQr(null) }
  }
  useEffect(() => { load() }, [])

  const save = async () => {
    if (!file && !qr) { toast.error('Choose the QR image first'); return }
    setBusy(true)
    try {
      const form = new FormData(); form.append('provider', provider); form.append('accountName', accountName); if (file) form.append('files', file, file.name)
      await saveMyPaymentQr(form); setFile(null); if (input.current) input.current.value = ''; toast.success('Payment QR saved'); await load()
    } catch (e) { toast.error(e?.response?.data?.message || 'Could not save the QR') } finally { setBusy(false) }
  }
  const remove = async () => {
    setBusy(true)
    try { await deleteMyPaymentQr(); toast.success('Payment QR removed'); setQr(null); setAccountName('') }
    catch (e) { toast.error(e?.response?.data?.message || 'Could not remove it') } finally { setBusy(false) }
  }

  return (
    <div className="space-y-3 rounded-xl border border-ink-faint/20 bg-surface p-4">
      <div>
        <p className="text-sm font-semibold text-ink-900">Your payment QR code</p>
        <p className="text-sm text-ink-muted">Upload the QR code you use to receive money (for example from your GCash or Maya app: Receive Money, then Show QR). When your work is verified, the employer scans it with their own wallet app and sends your payment. It is shown only to employers who owe you a payment, and to admins.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
        <div className="mx-auto grid h-40 w-40 place-items-center overflow-hidden rounded-xl border border-ink-faint/25 bg-white">
          {qr ? <QrImage load={fetchMyPaymentQrImage} version={qr.updatedAt} alt="Your payment QR code" className="h-full w-full object-contain" /> : <span className="px-3 text-center text-xs text-ink-muted">{qr === undefined ? 'Loading…' : 'No QR uploaded yet'}</span>}
        </div>
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Wallet"><Select value={provider} onChange={(e) => setProvider(e.target.value)}>{PROVIDERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
            <Field label="Name on the account"><Input value={accountName} maxLength={80} onChange={(e) => setAccountName(e.target.value)} placeholder="So the employer can check the name" /></Field>
          </div>
          <div>
            <label className="text-sm font-medium text-ink-900" htmlFor="payment-qr-file">{qr ? 'Replace the QR image (optional)' : 'QR image (PNG, JPG or WebP, up to 2 MB)'}</label>
            <input id="payment-qr-file" ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="mt-1 block w-full text-sm" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="accent" isLoading={busy} onClick={save}>{qr ? 'Save changes' : 'Save QR'}</Button>
            {qr ? <Button size="sm" variant="ghost" className="border border-danger-600/30 text-danger-600" disabled={busy} onClick={remove}>Remove</Button> : null}
          </div>
        </div>
      </div>
    </div>
  )
}
