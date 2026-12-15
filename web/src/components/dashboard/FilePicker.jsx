import { useRef, useState } from 'react'
import { LuPaperclip, LuX } from 'react-icons/lu'
import { Button } from '../ui/Button'
import { SelectedFiles } from './SelectedFiles'
import { MAX_FILES, acceptFor, hintFor, addFiles } from '../../shared/fileRules'
/** Picks up to 3 files of at most 10 MB each (the server checks the real contents again). */
export const FilePicker = ({ files, onFiles, label = 'Attach files', scope = 'WORK' }) => {
  const input = useRef(null)
  const [error, setError] = useState('')
  const pick = (e) => {
    const { next, error: problem } = addFiles([...e.target.files], files, scope)
    e.target.value = ''; onFiles(next); setError(problem)
  }
  return (
    <div>
      <input ref={input} type="file" multiple accept={acceptFor(scope)} onChange={pick} className="hidden" />
      <Button type="button" size="sm" variant="ghost" className="border border-ink-faint/30" onClick={() => input.current?.click()} disabled={files.length >= MAX_FILES}><LuPaperclip className="h-4 w-4" /> {label}</Button>
      <p className="mt-1.5 text-xs text-ink-muted">{hintFor(scope)}</p>
      {error ? <p role="alert" className="mt-1.5 text-xs text-danger-600">{error}</p> : null}
      <SelectedFiles files={files} onRemove={(f) => onFiles(files.filter((x) => x !== f))} />
    </div>
  )
}
