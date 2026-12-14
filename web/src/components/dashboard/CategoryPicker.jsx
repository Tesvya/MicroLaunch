import { CATEGORIES, CATEGORY_VALUES } from '../../shared/categories'

/** Tick the kinds of work you would enjoy. Only categories from the shared list exist, so they always match listings. */
export const CategoryPicker = ({ value = [], onChange }) => {
  const chosen = value.filter((v) => CATEGORY_VALUES.includes(v))
  const toggle = (v) => onChange(chosen.includes(v) ? chosen.filter((x) => x !== v) : [...chosen, v])
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Interests">
      {CATEGORIES.map((c) => (
        <button key={c.value} type="button" aria-pressed={chosen.includes(c.value)} onClick={() => toggle(c.value)}
          className={`rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors ${chosen.includes(c.value) ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-faint/30 text-ink-muted hover:border-ink-900/40'}`}>{c.label}</button>
      ))}
    </div>
  )
}
