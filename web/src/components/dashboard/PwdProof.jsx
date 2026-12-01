import { useRef, useState } from 'react'
import { LuPaperclip, LuX, LuBot } from 'react-icons/lu'
import { AttachmentList } from '../applications/AttachmentList'
import { downloadPwdFile } from '../../services/user/profile.service'
import { Button } from '../ui/Button'
import { Select } from '../ui/Input'

const MAX_FILES = 3, MAX_MB = 3
const ALLOWED_EXT = ['pdf', 'png', 'jpg', 'jpeg', 'doc', 'docx']
export const DOCUMENT_TYPES = [
  { value: 'PWD_ID', label: 'PWD ID' },
  { value: 'SENIOR_ID', label: 'Senior Citizen ID' },
  { value: 'SCHOOL_ID', label: 'School ID' },
  { value: 'OTHER', label: 'Other supporting document (checked by an admin)' }
]
// The ID that proves each group. Picking the group suggests the matching document.
export const DOCUMENT_FOR_GROUP = { PWD: 'PWD_ID', SENIOR_CITIZEN: 'SENIOR_ID', STUDENT: 'SCHOOL_ID' }
const BANNER = {
  PENDING: { tone: 'border-amber-500/30 bg-amber-100/40', text: 'Your ID is waiting for an administrator to check it. You can apply to side-hustles as soon as it is approved.' },
  APPROVED: { tone: 'border-success-600/30 bg-success-100/50', text: 'Your ID is verified. You can apply to side-hustles.' },
  REJECTED: { tone: 'border-danger-600/30 bg-danger-100/50', text: 'Your ID was not approved. Upload a new one below.' }
}

/** ID verification on My Profile. Photos are read automatically (OCR); anything unclear goes to an administrator. */
export const PwdProof = ({ verification, files, onFiles, documentType, onDocumentType }) => {
  const input = useRef(null)
  const [error, setError] = useState('')
  const banner = verification && BANNER[verification.status]
  const needsProof = !verification || verification.status === 'REJECTED'

  const onPick = (e) => {
    const picked = [...e.target.files]
    e.target.value = ''
    const problems = [], next = [...files]
    for (const f of picked) {
      if (!ALLOWED_EXT.includes(f.name.split('.').pop().toLowerCase())) { problems.push(`"${f.name}" is not a PDF, PNG, JPG or Word file.`); continue }
      if (f.size === 0) { problems.push(`"${f.name}" is empty.`); continue }
      if (f.size > MAX_MB * 1024 * 1024) { problems.push(`"${f.name}" is larger than ${MAX_MB} MB.`); continue }
      if (next.some((x) => x.name === f.name && x.size === f.size)) continue
      if (next.length >= MAX_FILES) { problems.push(`You can attach up to ${MAX_FILES} files.`); break }
      next.push(f)
    }
    onFiles(next); setError(problems.join(' '))
  }

  return (
    <div className="space-y-3 rounded-xl border border-ink-faint/20 bg-canvas p-4">
      <p className="text-sm font-semibold text-ink-900">Verify your account</p>
      {banner ? (
        <div className={`rounded-xl border px-4 py-3 text-sm text-ink-900 ${banner.tone}`}>
          {verification.autoVerified ? <span className="mr-1 inline-flex items-center gap-1 font-medium text-success-600"><LuBot className="h-3.5 w-3.5" />Checked automatically.</span> : null}
          {banner.text}
          {verification.rejectionReason ? <p className="mt-1">Reason: {verification.rejectionReason}</p> : null}
          {verification.status === 'PENDING' && verification.ocr?.note ? <p className="mt-1 text-xs text-ink-muted">{verification.ocr.note}</p> : null}
        </div>
      ) : <p className="text-xs text-ink-muted">You must verify your account with a valid ID before you can apply. This keeps the platform safe for everyone.</p>}
      {verification?.files?.length ? <AttachmentList attachments={verification.files} download={downloadPwdFile} /> : null}
      {needsProof ? (
        <div className="space-y-2">
          <label className="block text-sm font-medium text-ink-900">Which document are you uploading?
            <Select className="mt-1.5" value={documentType} onChange={(e) => onDocumentType(e.target.value)}>{DOCUMENT_TYPES.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}</Select>
          </label>
          <p className="text-xs text-ink-muted">Upload a clear photo (PNG or JPG) where your name is readable. The system reads it and approves it automatically if the ID type and your account name match. Only you and the admins can see it. It is sent when you save your profile.</p>
          <input ref={input} type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.doc,.docx" onChange={onPick} className="hidden" />
          <Button size="sm" variant="ghost" className="border border-ink-faint/30" onClick={() => input.current?.click()} disabled={files.length >= MAX_FILES}><LuPaperclip className="h-4 w-4" /> Attach files</Button>
          <p className="text-xs text-ink-muted">PDF, PNG, JPG or Word &middot; up to {MAX_FILES} files &middot; {MAX_MB} MB each</p>
          {error ? <p role="alert" className="text-xs text-danger-600">{error}</p> : null}
          {files.length ? (
            <ul className="space-y-1.5">
              {files.map((f) => (
                <li key={`${f.name}-${f.size}`} className="flex items-center gap-2 rounded-xl border border-ink-faint/20 bg-surface px-3 py-2 text-sm">
                  <span className="min-w-0 flex-1 truncate text-ink-900">{f.name}</span>
                  <button type="button" aria-label={`Remove ${f.name}`} onClick={() => onFiles(files.filter((x) => x !== f))} className="text-ink-faint hover:text-danger-600"><LuX className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
