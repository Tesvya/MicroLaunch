import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { getMyPayoutAccount, saveMyPayoutAccount, deleteMyPayoutAccount } from '../../services/payments.service'
import { Button } from '../ui/Button'
import { Field, Select, Input } from '../ui/Input'

const PROVIDERS = [['PAYPAL', 'PayPal'], ['GCASH', 'GCash'], ['MAYA', 'Maya']]

/** Where MICROLAUNCH sends the worker's money once an employer's payment (PayPal, GCash or Maya) is confirmed. */
export const PayoutAccountCard = () => {
  const [account, setAccount] = useState(undefined) // undefined = loading, null = none
  const [provider, setProvider] = useState('PAYPAL')
  const [accountName, setAccountName] = useState('')
  const [destination, setDestination] = useState('')
  const [busy, setBusy] = useState(false)
  const isPaypal = provider === 'PAYPAL'
  const label = PROVIDERS.find(([v]) => v === provider)?.[1]

  const load = async () => {
    try {
      const a = (await getMyPayoutAccount()).data?.properties?.payoutAccount || null
      setAccount(a); if (a) { setProvider(a.provider); setAccountName(a.accountName); setDestination(a.destination) }
    } catch { setAccount(null) }
  }
  useEffect(() => { load() }, [])

  const save = async () => {
    setBusy(true)
    try { const r = await saveMyPayoutAccount({ provider, accountName, destination }); toast.success(r.data?.message || 'Payout account saved'); await load() }
    catch (e) { toast.error(e?.response?.data?.message || 'Could not save the payout account') } finally { setBusy(false) }
  }
  const remove = async () => {
    setBusy(true)
    try { await deleteMyPayoutAccount(); toast.success('Payout account removed'); setAccount(null); setAccountName(''); setDestination('') }
    catch (e) { toast.error(e?.response?.data?.message || 'Could not remove it') } finally { setBusy(false) }
  }

  return (
    <div className="space-y-3 rounded-xl border border-ink-faint/20 bg-surface p-4">
      <div>
        <p className="text-sm font-semibold text-ink-900">Your payout account</p>
        <p className="text-sm text-ink-muted">When an employer pays through PayPal, GCash or Maya, MICROLAUNCH sends the money on to this account. Employers only see the wallet name, never your full email or number.</p>
        {account === null ? <p className="mt-2 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-ink-900">Add this before an employer pays you, so your money has somewhere to go.</p> : null}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Send my money to"><Select value={provider} onChange={(e) => setProvider(e.target.value)}>{PROVIDERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
        <Field label={`Name on the ${label} account`}><Input value={accountName} maxLength={80} onChange={(e) => setAccountName(e.target.value)} placeholder="Full name" /></Field>
        <Field label={isPaypal ? 'PayPal email' : `${label} mobile number`}><Input value={destination} maxLength={120} inputMode={isPaypal ? 'email' : 'tel'} onChange={(e) => setDestination(e.target.value)} placeholder={isPaypal ? 'you@example.com' : '0917 123 4567'} /></Field>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="accent" isLoading={busy} onClick={save}>{account ? 'Save changes' : 'Save payout account'}</Button>
        {account ? <Button size="sm" variant="ghost" className="border border-danger-600/30 text-danger-600" disabled={busy} onClick={remove}>Remove</Button> : null}
      </div>
    </div>
  )
}
