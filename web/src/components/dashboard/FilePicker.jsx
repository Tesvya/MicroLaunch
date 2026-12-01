import { useRef, useState } from 'react'
import { LuPaperclip, LuX } from 'react-icons/lu'
import { Button } from '../ui/Button'
const MAX_FILES = 3, MAX_MB = 3, EXT = ['pdf', 'png', 'jpg', 'jpeg', 'doc', 'docx']
/** Picks up to 3 PDF/PNG/JPG/Word files of at most 3 MB each (the server checks again). */
export const FilePicker = ({ files, onFiles, label = 'Attach files' }) => {
  const input = useRef(null)
  const [error, setError] = useState('')
  const pick = (e) => {
    const next = [...files], problems = []
    for (const f of [...e.target.files]) {
      if (!EXT.includes(f.name.split('.').pop().toLowerCase())) problems.push(`"${f.name}" is not a PDF, PNG, JPG or Word file.`)
      else if (f.size === 0) problems.push(`"${f.name}" is empty.`)
      else if (f.size > MAX_MB * 1048576) problems.push(`"${f.name}" is larger than ${MAX_MB} MB.`)
      else if (next.some((x) => x.name === f.name && x.size === f.size)) continue
      else if (next.length >= MAX_FILES) problems.push(`You can attach up to ${MAX_FILES} files.`)
      else next.push(f)
    }
    e.target.value = ''; onFiles(next); setError(problems.join(' '))
  }
  return (
    <div>
      <input ref={input} type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.doc,.docx" onChange={pick} className="hidden" />
      <Button type="button" size="sm" variant="ghost" className="border border-ink-faint/30" onClick={() => input.current?.click()} disabled={files.length >= MAX_FILES}><LuPaperclip className="h-4 w-4" /> {label}</Button>
      <p className="mt-1.5 text-xs text-ink-muted">PDF, PNG, JPG or Word &middot; up to {MAX_FILES} files &middot; {MAX_MB} MB each</p>
      {error ? <p role="alert" className="mt-1.5 text-xs text-danger-600">{error}</p> : null}
      {files.length ? <ul className="mt-2 space-y-1.5">{files.map((f) => <li key={f.name + f.size} className="flex items-center gap-2 rounded-xl border border-ink-faint/20 bg-surface px-3 py-2 text-sm"><LuPaperclip className="h-4 w-4 shrink-0 text-ink-faint" /><span className="min-w-0 flex-1 truncate text-ink-900">{f.name}</span><button type="button" aria-label={`Remove ${f.name}`} onClick={() => onFiles(files.filter((x) => x !== f))} className="text-ink-faint hover:text-danger-600"><LuX className="h-4 w-4" /></button></li>)}</ul> : null}
    </div>
  )
}
