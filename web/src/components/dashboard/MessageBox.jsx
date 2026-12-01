import { useState } from 'react'
import { Textarea } from '../ui/Input'
import { Button } from '../ui/Button'
/** Asks for a message (at least 10 characters) that is sent to the other person with the decision. */
export const MessageBox = ({ label, placeholder, submitLabel, tone = 'accent', busy, onSubmit, onCancel }) => {
  const [text, setText] = useState('')
  return (
    <div className="mt-4 rounded-xl border border-ink-faint/20 bg-canvas p-4">
      <p className="mb-2 text-sm font-medium text-ink-900">{label}</p>
      <Textarea rows={3} maxLength={500} aria-label={label} placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value)} />
      <p className="mt-1 text-xs text-ink-muted">At least 10 characters. {text.length}/500</p>
      <div className="mt-3 flex gap-2">
        <Button size="sm" variant={tone} isLoading={busy} disabled={text.trim().length < 10} onClick={() => onSubmit(text.trim())}>{submitLabel}</Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  )
}
