import { useState } from 'react'
import { Textarea, Select, Field } from '../ui/Input'
import { Button } from '../ui/Button'
const CATEGORIES = [['PAYMENT', 'Payment problem'], ['WORK_QUALITY', 'Work or requirements'], ['FAKE_LISTING', 'Fake or misleading listing'], ['CONDUCT', 'Behaviour'], ['OTHER', 'Something else']]
/** A short report sent to the administrators, who resolve it and tell the reporter the outcome. */
export const ReportForm = ({ busy, onSubmit, onCancel }) => {
  const [category, setCategory] = useState('OTHER')
  const [message, setMessage] = useState('')
  return (
    <div className="mt-4 space-y-3 rounded-xl border border-ink-faint/20 bg-canvas p-4">
      <Field label="What kind of problem?"><Select value={category} onChange={(e) => setCategory(e.target.value)}>{CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
      <Field label="What happened?" hint="At least 10 characters. An administrator will review it and reply."><Textarea rows={3} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} /></Field>
      <div className="flex gap-2"><Button size="sm" variant="accent" isLoading={busy} disabled={message.trim().length < 10} onClick={() => onSubmit({ category, message: message.trim() })}>Send report</Button><Button size="sm" variant="ghost" onClick={onCancel}>Cancel</Button></div>
    </div>
  )
}
