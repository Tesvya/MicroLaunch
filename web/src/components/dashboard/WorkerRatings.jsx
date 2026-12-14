import { useState } from 'react'
import { toast } from 'sonner'
import { StarRow, StarPicker } from '../ui/Stars'
import { Button } from '../ui/Button'
import { Field, Textarea } from '../ui/Input'
import { rateWorker } from '../../services/user/ratings.service'

/** "4.5 ★★★★☆ · 3 ratings · 100% would hire again" */
export const RatingSummary = ({ summary, empty = 'No ratings yet' }) => {
  if (!summary?.count) return <p className="text-sm text-ink-muted">{empty}</p>
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="text-lg font-semibold text-ink-900">{summary.average.toFixed(1)}</span>
      <StarRow value={summary.average} />
      <span className="text-sm text-ink-muted">{summary.count} rating{summary.count === 1 ? '' : 's'}</span>
      {summary.wouldHireAgainCount > 0 ? <span className="text-sm text-success-600">{summary.wouldHireAgainPercent}% would hire again</span> : null}
    </div>
  )
}

export const ReviewList = ({ reviews = [] }) => (
  <ul className="space-y-3">
    {reviews.map((r) => (
      <li key={r._id} className="rounded-xl border border-ink-faint/20 bg-surface p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <StarRow value={r.stars} />
          <span className="text-xs text-ink-muted">{new Date(r.createdAt).toLocaleDateString()}</span>
        </div>
        {r.comment ? <p className="mt-2 whitespace-pre-wrap text-sm text-ink-900">{r.comment}</p> : null}
        <p className="mt-2 text-xs text-ink-muted">{r.business}{r.listingTitle ? <> &middot; {r.listingTitle}</> : null}{r.wouldHireAgain === true ? ' · Would hire again' : r.wouldHireAgain === false ? ' · Would not hire again' : ''}</p>
      </li>
    ))}
  </ul>
)

/** Employer form: rate the worker for a finished, verified job. Editing a saved rating is allowed. */
export const RateWorkerForm = ({ application, existing, onSaved, onCancel }) => {
  const [stars, setStars] = useState(existing?.stars || 0)
  const [again, setAgain] = useState(existing?.wouldHireAgain ?? null)
  const [comment, setComment] = useState(existing?.comment || '')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    if (!stars) { toast.error('Please choose a star rating'); return }
    setBusy(true)
    try {
      const r = await rateWorker({ applicationId: application._id, stars, wouldHireAgain: again, comment: comment.trim() })
      toast.success(r.data?.message || 'Rating saved'); onSaved?.()
    } catch (err) { toast.error(err?.response?.data?.message || 'Could not save the rating') }
    finally { setBusy(false) }
  }
  const pill = (on, tone) => `rounded-xl border px-4 py-2 text-sm font-medium transition-colors ${on ? (tone === 'good' ? 'border-success-600 bg-success-100 text-success-600' : 'border-danger-600 bg-danger-100 text-danger-600') : 'border-ink-faint/30 text-ink-muted hover:border-ink-900/40'}`
  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border border-amber-500/30 bg-amber-100/30 p-4">
      <p className="text-sm text-ink-muted">How was it working with <span className="font-medium text-ink-900">{application.userId?.name}</span>? Other employers will see your rating and comment when they review this person&rsquo;s applications. The worker sees them on their profile.</p>
      <div role="group" aria-labelledby="rate-stars"><p id="rate-stars" className="mb-1.5 text-sm font-medium text-ink-900">Overall experience</p><StarPicker value={stars} onChange={setStars} /></div>
      <div role="group" aria-labelledby="rate-again">
        <p id="rate-again" className="mb-1.5 text-sm font-medium text-ink-900">Would you hire them again?</p>
        <div className="flex gap-2">
          <button type="button" aria-pressed={again === true} onClick={() => setAgain(again === true ? null : true)} className={pill(again === true, 'good')}>Yes</button>
          <button type="button" aria-pressed={again === false} onClick={() => setAgain(again === false ? null : false)} className={pill(again === false, 'bad')}>No</button>
        </div>
      </div>
      <Field label="Comment (optional)" hint="Be specific and fair: reliability, quality, communication. Up to 500 characters."><Textarea rows={3} maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="e.g. Delivered on time and followed the brief closely." /></Field>
      <div className="flex gap-2">
        <Button type="submit" variant="accent" size="sm" isLoading={busy}>{existing ? 'Update rating' : 'Save rating'}</Button>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  )
}
