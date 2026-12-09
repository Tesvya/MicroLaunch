import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { LuBadgeCheck, LuClock, LuCircleX, LuPaperclip, LuX } from 'react-icons/lu'
import { getMyBusiness, submitBusiness, downloadEmployerFile } from '../../../services/employer/employer.service'
import { AttachmentList } from '../../../components/applications/AttachmentList'
import { Card } from '../../../components/ui/Card'
import { Button } from '../../../components/ui/Button'
import { Field, Input, Textarea } from '../../../components/ui/Input'

const MAX_FILES = 3, MAX_MB = 3, EXT = ['pdf', 'png', 'jpg', 'jpeg', 'doc', 'docx']
const STATUS = {
  PENDING: { icon: LuClock, tone: 'border-amber-500/30 bg-amber-100/40 text-ink-900', text: 'Your business is waiting for verification by an administrator. You will be notified.' },
  APPROVED: { icon: LuBadgeCheck, tone: 'border-success-600/30 bg-success-100/50 text-success-600', text: 'Your business is verified. You can post listings, review applicants and pay workers.' },
  REJECTED: { icon: LuCircleX, tone: 'border-danger-600/30 bg-danger-100/50 text-danger-600', text: 'Your business was not approved. Fix the problem below and submit again.' }
}

const MyBusiness = () => {
  const input = useRef(null)
  const [employer, setEmployer] = useState(undefined)
  const [form, setForm] = useState({ businessName: '', businessType: '', contactNumber: '', address: '', description: '' })
  const [files, setFiles] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const load = () => getMyBusiness().then((r) => { const e = r.data?.properties?.employer || null; setEmployer(e); if (e) setForm({ businessName: e.businessName, businessType: e.businessType || '', contactNumber: e.contactNumber || '', address: e.address || '', description: e.description || '' }) }).catch(() => setEmployer(null))
  useEffect(() => { load() }, [])

  const pick = (e) => {
    const next = [...files], problems = []
    for (const f of [...e.target.files]) {
      const ext = f.name.split('.').pop().toLowerCase()
      if (!EXT.includes(ext)) problems.push(`"${f.name}" is not a PDF, PNG, JPG or Word file.`)
      else if (f.size > MAX_MB * 1048576) problems.push(`"${f.name}" is larger than ${MAX_MB} MB.`)
      else if (next.length >= MAX_FILES) problems.push(`Up to ${MAX_FILES} files.`)
      else next.push(f)
    }
    e.target.value = ''; setFiles(next); setError(problems.join(' '))
  }
  const submit = async (e) => {
    e.preventDefault(); setBusy(true)
    try {
      const fd = new FormData(); Object.entries(form).forEach(([k, v]) => fd.append(k, v)); files.forEach((f) => fd.append('files', f))
      await submitBusiness(fd); toast.success('Submitted for verification'); setFiles([]); await load()
    } catch (err) { toast.error(err?.response?.data?.message || 'Could not submit') } finally { setBusy(false) }
  }

  if (employer === undefined) return <p className="text-sm text-ink-muted">Loading...</p>
  const st = employer && STATUS[employer.verificationStatus]
  const canEdit = !employer || employer.verificationStatus === 'REJECTED'
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div><h1 className="text-2xl font-semibold text-ink-900">My Business</h1><p className="mt-1 text-sm text-ink-muted">Job seekers are protected from fake listings: an administrator verifies every employer before they can post.</p></div>
      {st ? <div className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${st.tone}`}><st.icon className="mt-0.5 h-4 w-4 shrink-0" /><p>{st.text}{employer.verificationStatus === 'REJECTED' && employer.rejectionReason ? <span className="mt-1 block font-normal text-ink-900">Reason: {employer.rejectionReason}</span> : null}</p></div> : null}
      <Card>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Business or employer name"><Input value={form.businessName} disabled={!canEdit} onChange={(e) => setForm({ ...form, businessName: e.target.value })} required /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Type of business" hint="e.g. bakery, online shop"><Input value={form.businessType} disabled={!canEdit} onChange={(e) => setForm({ ...form, businessType: e.target.value })} /></Field>
            <Field label="Contact number"><Input value={form.contactNumber} disabled={!canEdit} inputMode="tel" maxLength={20} placeholder="0917 123 4567" onChange={(e) => setForm({ ...form, contactNumber: e.target.value.replace(/[^0-9+\s\-()]/g, '') })} /></Field>
          </div>
          <Field label="Address"><Input value={form.address} disabled={!canEdit} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
          <Field label="About your business"><Textarea rows={3} maxLength={600} value={form.description} disabled={!canEdit} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          {canEdit ? (
            <div>
              <p className="mb-1.5 text-sm font-medium text-ink-900">Proof of legitimacy</p>
              <input ref={input} type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.doc,.docx" onChange={pick} className="hidden" />
              <Button variant="ghost" size="sm" className="border border-ink-faint/30" onClick={() => input.current?.click()} disabled={files.length >= MAX_FILES}><LuPaperclip className="h-4 w-4" /> Attach documents</Button>
              <p className="mt-1.5 text-xs text-ink-muted">Business permit, DTI/SEC registration, barangay clearance or a valid ID &middot; PDF, PNG, JPG or Word &middot; up to {MAX_FILES} files, {MAX_MB} MB each</p>
              {error ? <p role="alert" className="mt-1.5 text-xs text-danger-600">{error}</p> : null}
              {files.length ? <ul className="mt-2 space-y-1.5">{files.map((f) => <li key={f.name + f.size} className="flex items-center gap-2 rounded-xl border border-ink-faint/20 bg-canvas px-3 py-2 text-sm"><LuPaperclip className="h-4 w-4 shrink-0 text-ink-faint" /><span className="min-w-0 flex-1 truncate">{f.name}</span><button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles(files.filter((x) => x !== f))} className="text-ink-faint hover:text-danger-600"><LuX className="h-4 w-4" /></button></li>)}</ul> : null}
            </div>
          ) : <div><p className="mb-1.5 text-sm font-medium text-ink-900">Documents you sent</p><AttachmentList attachments={employer.files} download={downloadEmployerFile} /></div>}
          {canEdit ? <Button type="submit" variant="accent" isLoading={busy} disabled={files.length === 0}>{employer ? 'Submit again' : 'Submit for verification'}</Button> : null}
        </form>
      </Card>
    </div>
  )
}
export default MyBusiness
