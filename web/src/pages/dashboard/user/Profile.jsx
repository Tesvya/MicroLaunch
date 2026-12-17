import { useEffect, useState } from 'react'
import { weeklyHours } from '../../../shared/hours'
import { PaymentQrCard } from '../../../components/payments/PaymentQrCard'
import { PayoutAccountCard } from '../../../components/payments/PayoutAccountCard'
import { useForm, Controller } from 'react-hook-form'
import { toast } from 'sonner'
import { LuPlus, LuX } from 'react-icons/lu'
import { useProfileStore } from '../../../store/user/profile.store'
import { PwdProof, DOCUMENT_FOR_GROUP } from '../../../components/dashboard/PwdProof'
import { Card } from '../../../components/ui/Card'
import { Button } from '../../../components/ui/Button'
import { Field, Input, Textarea, Select } from '../../../components/ui/Input'
import { CategoryPicker } from '../../../components/dashboard/CategoryPicker'
import { ExperienceGuide } from '../../../components/dashboard/ExperienceGuide'
import { EXPERIENCE_LEVELS } from '../../../shared/experience'
import { AddressInput } from '../../../components/ui/AddressInput'
import { listMyRatings } from '../../../services/user/ratings.service'
import { RatingSummary, ReviewList } from '../../../components/dashboard/WorkerRatings'
const DAYS = [{ value:'MON',label:'Mon'},{value:'TUE',label:'Tue'},{value:'WED',label:'Wed'},{value:'THU',label:'Thu'},{value:'FRI',label:'Fri'},{value:'SAT',label:'Sat'},{value:'SUN',label:'Sun'}]
const TagInput = ({ value = [], onChange, placeholder }) => {
  const [draft, setDraft] = useState('')
  const add = () => { const c = draft.trim().toLowerCase(); if (c && !value.includes(c)) onChange([...value, c]); setDraft('') }
  return (
    <div>
      <div className="flex gap-2"><Input value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }} placeholder={placeholder} /><Button type="button" variant="ghost" onClick={add} className="shrink-0 border border-ink-faint/30"><LuPlus className="h-4 w-4" /></Button></div>
      {value.length > 0 ? <div className="mt-2.5 flex flex-wrap gap-2">{value.map((tag) => <span key={tag} className="inline-flex items-center gap-1.5 rounded-full bg-ink-900/5 px-3 py-1 text-xs font-medium text-ink-900">{tag}<button type="button" onClick={() => onChange(value.filter((t) => t !== tag))}><LuX className="h-3 w-3 text-ink-muted hover:text-danger-600" /></button></span>)}</div> : null}
    </div>
  )
}
const MyRatings = () => {
  const [data, setData] = useState(null)
  useEffect(() => { listMyRatings().then((r) => setData(r.data?.properties || null)).catch(() => setData(null)) }, [])
  return (
    <Card className="space-y-4">
      <div><h2 className="text-sm font-semibold uppercase tracking-wide text-ink-muted">Ratings from employers</h2><p className="mt-1 text-xs text-ink-muted">Employers rate your work after they verify it. Employers reviewing your future applications can see these ratings.</p></div>
      <RatingSummary summary={data?.summary} empty="No ratings yet. They appear here after an employer verifies your finished work and rates it." />
      {data?.ratings?.length ? <ReviewList reviews={data.ratings} /> : null}
    </Card>
  )
}
const Profile = () => {
  const { pwdVerification, fetchProfile, saveProfile, submitProof } = useProfileStore()
  const [disabilityTypes, setDisabilityTypes] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const { register, control, handleSubmit, reset, watch, setValue } = useForm({ defaultValues: { bio:'',skills:[],interests:[],qualifications:'',experienceLevel:'NONE',weeklyAvailabilityHours:0,hoursUnit:'WEEK',hoursValue:0,availableDays:[],preferredWorkMode:'ANY',userGroup:'OTHER',monthlyIncomeGoal:0,savingsGoal:0,location:'' } })
  const [proofFiles, setProofFiles] = useState([])
  const group = watch('userGroup')
  const [documentType, setDocumentType] = useState('OTHER')
  const proofOpen = !pwdVerification || pwdVerification.status === 'REJECTED'
  useEffect(() => { if (proofOpen) setDocumentType(DOCUMENT_FOR_GROUP[group] || 'OTHER') }, [group, proofOpen])
  const selectedDays = watch('availableDays')
  useEffect(() => { fetchProfile().then((r) => { const e = r.data?.properties?.profile; if (e) reset({ ...e, hoursUnit: e.hoursUnit || 'WEEK', hoursValue: e.hoursValue || e.weeklyAvailabilityHours || 0 }) }).finally(() => setIsLoading(false)) }, [])
  const toggleDay = (day) => setValue('availableDays', selectedDays.includes(day) ? selectedDays.filter((d) => d !== day) : [...selectedDays, day])
  const onSubmit = async (data) => {
    const sendingProof = proofOpen && proofFiles.length > 0
    const needsProof = data.userGroup === 'PWD' && (!pwdVerification || pwdVerification.status === 'REJECTED')
    if (needsProof && proofFiles.length === 0) { toast.error('Attach your PWD ID first'); return }
    if (needsProof && documentType !== 'PWD_ID') { toast.error('To choose PWD, upload a PWD ID'); return }
    setIsSaving(true)
    try {
      let verified = false
      if (sendingProof) { const r = await submitProof(proofFiles, documentType, disabilityTypes); verified = r.data?.properties?.pwdVerification?.status === 'APPROVED'; setProofFiles([]) }
      await saveProfile({ ...data, hoursUnit: data.hoursUnit || 'WEEK', hoursValue: Number(data.hoursValue)||0, weeklyAvailabilityHours: weeklyHours(data.hoursValue, data.hoursUnit, data.availableDays?.length), monthlyIncomeGoal: Number(data.monthlyIncomeGoal)||0, savingsGoal: Number(data.savingsGoal)||0 }); toast.success(sendingProof ? (verified ? 'Profile saved. Your ID was verified automatically.' : 'Profile saved. Your ID was sent to an administrator to check.') : 'Profile saved') }
    catch (e) { toast.error(e?.response?.data?.message || 'Could not save profile') }
    finally { setIsSaving(false) }
  }
  if (isLoading) return <p className="text-sm text-ink-muted">Loading your profile...</p>
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div><h1 className="text-2xl font-semibold text-ink-900">My Profile</h1><p className="mt-1 text-sm text-ink-muted">The more accurate this is, the better your matches will be.</p></div>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <Card className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-muted">About you</h2>
          <Field label="Short bio"><Textarea placeholder="Tell us a bit about yourself" {...register('bio')} /></Field>
          <Field label="Education" hint="Your highest education, course or certificate"><Input placeholder="e.g. BS Information Technology, TESDA NC II" {...register('qualifications')} /></Field>
          <Field label="I am currently a..."><Select {...register('userGroup')}><option value="STUDENT">Student</option><option value="FREELANCER">Freelancer</option><option value="UNEMPLOYED">Unemployed / Job seeker</option><option value="PART_TIME_WORKER">Part-time worker</option><option value="SENIOR_CITIZEN">Senior citizen</option><option value="PWD">Person with Disability (PWD)</option><option value="OTHER">Other</option></Select></Field>
          <PwdProof verification={pwdVerification} files={proofFiles} onFiles={setProofFiles} documentType={documentType} onDocumentType={setDocumentType} disabilityTypes={disabilityTypes} onDisabilityTypes={setDisabilityTypes} onTypesSaved={() => fetchProfile()} />
          <Field label="Location" hint="Start typing your city or barangay and pick from the suggestions"><Controller control={control} name="location" render={({ field }) => <AddressInput value={field.value || ''} onChange={field.onChange} placeholder="e.g. Cebu City" />} /></Field>
        </Card>
        <Card className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-muted">Skills &amp; interests</h2>
          <Field label="Skills" hint="Press Enter to add each skill"><Controller control={control} name="skills" render={({ field }) => <TagInput value={field.value} onChange={field.onChange} placeholder="e.g. writing, excel, driving" />} /></Field>
          <Field label="Interests" hint="Tick the kinds of work you would enjoy. Jobs in these categories score higher for you."><Controller control={control} name="interests" render={({ field }) => <CategoryPicker value={field.value || []} onChange={field.onChange} />} /></Field>
          <Field label="Experience level"><Select {...register('experienceLevel')}>{EXPERIENCE_LEVELS.map((l) => <option key={l.value} value={l.value}>{l.short}</option>)}</Select><ExperienceGuide value={watch('experienceLevel')} audience="worker" /></Field>
        </Card>
        <Card className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-muted">Availability</h2>
          <Field label="Hours you can commit" hint={watch('hoursUnit') === 'DAY' ? (selectedDays?.length ? `About ${weeklyHours(watch('hoursValue'), 'DAY', selectedDays.length)} hours a week, counted over the ${selectedDays.length} days you pick below` : 'Pick the days you are free below to see your hours per week') : 'Matching uses hours per week'}><div className="flex gap-2"><Input type="number" min="0" max="168" step="0.5" aria-label="Hours" {...register('hoursValue')} /><Select aria-label="Per day or per week" className="w-36" {...register('hoursUnit')}><option value="WEEK">per week</option><option value="DAY">per day</option></Select></div></Field>
          <Field label="Days you're generally free"><div className="flex flex-wrap gap-2">{DAYS.map((day) => <button key={day.value} type="button" onClick={() => toggleDay(day.value)} className={`rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors ${selectedDays.includes(day.value) ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-faint/30 text-ink-muted hover:border-ink-900/40'}`}>{day.label}</button>)}</div></Field>
          <Field label="Preferred work mode"><Select {...register('preferredWorkMode')}><option value="ANY">No preference</option><option value="REMOTE">Remote</option><option value="ONSITE">Onsite</option><option value="HYBRID">Hybrid</option></Select></Field>
        </Card>
        <Card className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-muted">Financial goals</h2>
          <Field label="Monthly income goal (PHP)"><Input type="number" min="0" {...register('monthlyIncomeGoal')} /></Field>
          <Field label="Monthly savings goal (PHP)"><Input type="number" min="0" {...register('savingsGoal')} /></Field>
        </Card>
        <Button type="submit" variant="accent" isLoading={isSaving}>Save profile</Button>
      </form>
      <Card><h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-muted">Get paid</h2><div className="space-y-4"><PayoutAccountCard /><div><p className="mb-2 text-xs text-ink-muted">Optional: employers can also pay you directly by scanning your own QR code.</p><PaymentQrCard /></div></div></Card>
      <MyRatings />
    </div>
  )
}
export default Profile
