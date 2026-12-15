import { useState } from 'react'
import { weeklyHours } from '../../shared/hours'
import { toast } from 'sonner'
import { Button } from '../ui/Button'
import { CheckGroup } from '../ui/CheckGroup'
import { WORK_DEMANDS } from '../../shared/accessibility'
import { Field, Input, Textarea, Select } from '../ui/Input'
import { AddressInput } from '../ui/AddressInput'
import { CATEGORIES, subcategoriesOf } from '../../shared/categories'
import { EXPERIENCE_LEVELS } from '../../shared/experience'
import { ExperienceGuide } from './ExperienceGuide'
const emptyForm = { title:'',description:'',requiredSkills:'',category:'',subcategory:'',experienceLevelRequired:'NONE',estimatedWeeklyHours:0,hoursUnit:'WEEK',hoursValue:0,subcategoryOther:'',workMode:'REMOTE',location:'',payType:'PER_TASK',payAmountMin:0,payAmountMax:0,openings:1,status:'ACTIVE',workDemands:[] }
export const ListingForm = ({ initial, onSubmit, onCancel }) => {
  const [form, setForm] = useState(initial ? { ...emptyForm, ...initial, requiredSkills:(initial.requiredSkills||[]).join(', '), category:(initial.category||[])[0]||'', subcategory: initial.subcategory||'', hoursUnit: initial.hoursUnit||'WEEK', hoursValue: initial.hoursValue || initial.estimatedWeeklyHours || 0, subcategoryOther: initial.subcategoryOther||'' } : emptyForm)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const handleSubmit = async (e) => {
    e.preventDefault(); setIsSubmitting(true)
    try { await onSubmit({ ...form, requiredSkills: form.requiredSkills.split(',').map((s)=>s.trim()).filter(Boolean), category: form.category ? [form.category] : [], subcategory: form.category ? form.subcategory : '', hoursUnit: form.hoursUnit || 'WEEK', hoursValue: Number(form.hoursValue)||0, estimatedWeeklyHours: weeklyHours(form.hoursValue, form.hoursUnit, (form.requiredDays||[]).length), subcategoryOther: form.subcategory === 'other' ? (form.subcategoryOther||'').trim() : '', payAmountMin: Number(form.payAmountMin)||0, payAmountMax: Number(form.payAmountMax)||0, openings: Math.max(1, Math.floor(Number(form.openings)||1)), workDemands: form.workDemands || [] }) }
    catch (e) { toast.error(e?.response?.data?.message||'Could not save listing') }
    finally { setIsSubmitting(false) }
  }
  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Field label="Title"><Input value={form.title} onChange={(e)=>setForm({...form,title:e.target.value})} required /></Field>
      <Field label="Description"><Textarea value={form.description} onChange={(e)=>setForm({...form,description:e.target.value})} required /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Required skills" hint="Comma-separated"><Input value={form.requiredSkills} onChange={(e)=>setForm({...form,requiredSkills:e.target.value})} placeholder="writing, excel" /></Field>
        <Field label="Category" hint="The kind of work this is"><Select value={form.category} onChange={(e)=>setForm({...form,category:e.target.value,subcategory:'',subcategoryOther:''})} required><option value="">Choose a category</option>{CATEGORIES.map((c)=><option key={c.value} value={c.value}>{c.label}</option>)}</Select></Field>
      </div>
      <Field label="Subcategory" hint="More specific, so the right people find it"><Select value={form.subcategory} onChange={(e)=>setForm({...form,subcategory:e.target.value})} required disabled={!form.category}><option value="">{form.category ? 'Choose a subcategory' : 'Choose a category first'}</option>{subcategoriesOf(form.category).map((c)=><option key={c.value} value={c.value}>{c.label}</option>)}</Select></Field>
      {form.subcategory === 'other' ? <Field label="Describe the subcategory" hint="A few words, so people can find it"><Input value={form.subcategoryOther} maxLength={60} onChange={(e)=>setForm({...form,subcategoryOther:e.target.value})} placeholder="For example: Calligraphy lessons" /></Field> : null}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Experience required"><Select value={form.experienceLevelRequired} onChange={(e)=>setForm({...form,experienceLevelRequired:e.target.value})}>{EXPERIENCE_LEVELS.map((l)=><option key={l.value} value={l.value}>{l.short}</option>)}</Select></Field>
        <Field label="Work mode"><Select value={form.workMode} onChange={(e)=>setForm({...form,workMode:e.target.value})}><option value="REMOTE">Remote</option><option value="ONSITE">Onsite</option><option value="HYBRID">Hybrid</option></Select></Field>
      </div>
      <ExperienceGuide value={form.experienceLevelRequired} audience="listing" />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Estimated hours" hint={form.hoursUnit === 'DAY' ? `About ${weeklyHours(form.hoursValue, 'DAY', (form.requiredDays||[]).length)} hours a week, counted as 5 working days` : 'Matching uses hours per week'}><div className="flex gap-2"><Input type="number" min="0" max="168" step="0.5" aria-label="Hours" value={form.hoursValue} onChange={(e)=>setForm({...form,hoursValue:e.target.value})} /><Select aria-label="Per day or per week" className="w-36" value={form.hoursUnit} onChange={(e)=>setForm({...form,hoursUnit:e.target.value})}><option value="WEEK">per week</option><option value="DAY">per day</option></Select></div></Field>
        <Field label="Location"><AddressInput value={form.location} onChange={(v)=>setForm({...form,location:v})} placeholder="Remote, or start typing a city or barangay" /></Field>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Pay type"><Select value={form.payType} onChange={(e)=>setForm({...form,payType:e.target.value})}><option value="HOURLY">Hourly</option><option value="PER_TASK">Per task</option><option value="FIXED">Fixed</option><option value="COMMISSION">Commission</option></Select></Field>
        <Field label="Pay min (PHP)"><Input type="number" min="0" value={form.payAmountMin} onChange={(e)=>setForm({...form,payAmountMin:e.target.value})} /></Field>
        <Field label="Pay max (PHP)"><Input type="number" min="0" value={form.payAmountMax} onChange={(e)=>setForm({...form,payAmountMax:e.target.value})} /></Field>
      </div>
      <div className="space-y-1">
        <CheckGroup legend="Physical demands of the job (optional)" options={WORK_DEMANDS} value={form.workDemands || []} onChange={(v)=>setForm({...form,workDemands:v})} />
        <p className="text-xs text-ink-muted">Tick only what the job genuinely cannot be done without. Verified workers with a disability that rules one out will not be shown this job by default. They can still choose to see it and apply. Leave empty when unsure.</p>
      </div>
      <Field label="Applicants needed" hint="How many people you plan to approve. The listing closes automatically once all openings are filled."><Input type="number" min="1" max="1000" value={form.openings ?? ''} onChange={(e)=>setForm({...form,openings:e.target.value})} required /></Field>
      <Field label="Status"><Select value={form.status} onChange={(e)=>setForm({...form,status:e.target.value})}><option value="ACTIVE">Active</option><option value="DRAFT">Draft</option><option value="CLOSED">Closed</option></Select></Field>
      <div className="flex gap-2 pt-2"><Button type="submit" variant="accent" isLoading={isSubmitting}>{initial?'Save changes':'Create listing'}</Button><Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button></div>
    </form>
  )
}
