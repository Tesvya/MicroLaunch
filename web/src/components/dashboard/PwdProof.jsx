import { useRef, useState } from 'react'
import { LuPaperclip, LuX, LuBot } from 'react-icons/lu'
import { AttachmentList } from '../applications/AttachmentList'
import { downloadPwdFile } from '../../services/user/profile.service'
import { Button } from '../ui/Button'
import { SelectedFiles } from './SelectedFiles'
import { Select } from '../ui/Input'
import { CheckGroup } from '../ui/CheckGroup'
import { DISABILITY_TYPES, disabilityLabel } from '../../shared/accessibility'
import { updateDisabilityTypes } from '../../services/user/profile.service'
import { toast } from 'sonner'

import { MAX_FILES, acceptFor, hintFor, addFiles } from '../../shared/fileRules'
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

const TYPE_SOURCE = { ID_SCAN: 'Read from your ID.', USER: 'Chosen by you.', ADMIN: 'Set by an administrator.' }

/** ID verification on My Profile. Photos are read automatically (OCR); anything unclear goes to an administrator. */
export const PwdProof = ({ verification, files, onFiles, documentType, onDocumentType, disabilityTypes = [], onDisabilityTypes = () => {}, onTypesSaved = () => {} }) => {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState([])
  const input = useRef(null)
  const [error, setError] = useState('')
  const banner = verification && BANNER[verification.status]
  const needsProof = !verification || verification.status === 'REJECTED'

  const onPick = (e) => {
    const picked = [...e.target.files]
    e.target.value = ''
    const { next, error: problem } = addFiles(picked, files, 'ID')
    onFiles(next); setError(problem)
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
      {verification?.documentType === 'PWD_ID' && verification.status !== 'REJECTED' ? (
        <div className="rounded-xl border border-ink-faint/20 bg-surface p-3 text-sm">
          <p className="font-medium text-ink-900">Your disability type</p>
          {editing ? (
            <div className="mt-2 space-y-2">
              <CheckGroup options={DISABILITY_TYPES} value={draft} onChange={setDraft} />
              <div className="flex gap-2">
                <Button size="sm" onClick={async () => { try { const r = await updateDisabilityTypes(draft); onTypesSaved(r.data?.properties?.pwdVerification); setEditing(false); toast.success('Saved') } catch (e) { toast.error(e?.response?.data?.message || 'Could not save') } }} disabled={!draft.length}>Save</Button>
                <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
              </div>
            </div>
          ) : (
            <>
              <p className="mt-1 text-ink-muted">{(verification.disabilityTypes || []).map(disabilityLabel).join(', ') || 'Not set'} <button type="button" className="ml-2 underline" onClick={() => { setDraft(verification.disabilityTypes || []); setEditing(true) }}>{(verification.disabilityTypes || []).length ? 'Change' : 'Choose'}</button></p>
              {(verification.disabilityTypes || []).length && TYPE_SOURCE[verification.typeSource] ? <p className="mt-0.5 text-xs text-ink-muted">{TYPE_SOURCE[verification.typeSource]}</p> : null}
              {!(verification.disabilityTypes || []).length ? <p className="mt-1 text-xs text-amber-500">{verification.ocr?.physicalDetected ? 'Your ID says physical or orthopedic. Please choose whether it affects your legs, your arms or both, so unsuitable work can be left out of your matches.' : 'We could not read a disability type from your ID. Choose yours so unsuitable work can be left out of your matches.'}</p> : null}
            </>
          )}
          <p className="mt-2 text-xs text-ink-muted">Once your PWD ID is verified, work that needs something your disability rules out (for example driving with a visual impairment) is left out of your matches. You can still show every listing and apply to anything. Employers you apply to can see this type.</p>
        </div>
      ) : null}
      {needsProof ? (
        <div className="space-y-2">
          <label className="block text-sm font-medium text-ink-900">Which document are you uploading?
            <Select className="mt-1.5" value={documentType} onChange={(e) => onDocumentType(e.target.value)}>{DOCUMENT_TYPES.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}</Select>
          </label>
          <p className="text-xs text-ink-muted">Upload a clear photo (PNG or JPG) where your name is readable. The system reads it and approves it automatically if the ID type and your account name match. Only you and the admins can see it. It is sent when you save your profile.</p>
          {documentType === 'PWD_ID' ? (
            <div className="space-y-1.5">
              <CheckGroup legend="Type of disability (optional: if your PWD ID shows it, we read it for you)" options={DISABILITY_TYPES} value={disabilityTypes} onChange={onDisabilityTypes} />
              <p className="text-xs text-ink-muted">Leave this empty and we will read the type from your ID when it is printed there. What you tick here always wins. Used only to leave out work you cannot do, such as driving jobs for a visual impairment. Types such as intellectual or psychosocial never hide any job. Admins and the employers you apply to can see it.</p>
            </div>
          ) : null}
          <input ref={input} type="file" multiple accept={acceptFor('ID')} onChange={onPick} className="hidden" />
          <Button size="sm" variant="ghost" className="border border-ink-faint/30" onClick={() => input.current?.click()} disabled={files.length >= MAX_FILES}><LuPaperclip className="h-4 w-4" /> Attach files</Button>
          <p className="text-xs text-ink-muted">{hintFor('ID')}</p>
          {error ? <p role="alert" className="text-xs text-danger-600">{error}</p> : null}
          <SelectedFiles files={files} onRemove={(f) => onFiles(files.filter((x) => x !== f))} />
        </div>
      ) : null}
    </div>
  )
}
