import { LuStar } from 'react-icons/lu'

/** Read-only row of stars. */
export const StarRow = ({ value = 0, size = 'h-4 w-4' }) => (
  <span className="inline-flex gap-0.5" role="img" aria-label={`${value} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((i) => <LuStar key={i} className={`${size} ${i <= Math.round(value) ? 'fill-amber-500 text-amber-500' : 'text-ink-faint'}`} />)}
  </span>
)

/** Clickable stars for giving a rating. */
export const StarPicker = ({ value, onChange }) => (
  <div className="flex gap-1" role="radiogroup" aria-label="Star rating">
    {[1, 2, 3, 4, 5].map((star) => (
      <button key={star} type="button" role="radio" aria-checked={star === value} aria-label={`${star} star${star > 1 ? 's' : ''}`} onClick={() => onChange(star)} className="focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded">
        <LuStar className={`h-6 w-6 transition-colors ${star <= value ? 'fill-amber-500 text-amber-500' : 'text-ink-faint hover:text-amber-400'}`} />
      </button>
    ))}
  </div>
)
