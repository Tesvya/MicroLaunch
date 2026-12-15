/** A labelled group of checkboxes for picking several values. options: [{ value, label, hint? }] */
export const CheckGroup = ({ legend, options, value = [], onChange, disabled = false }) => {
  const toggle = (v) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v])
  return (
    <fieldset className="space-y-2" disabled={disabled}>
      {legend ? <legend className="text-sm font-medium text-ink-900">{legend}</legend> : null}
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((o) => (
          <label key={o.value} className="flex cursor-pointer items-start gap-2 rounded-xl border border-ink-faint/25 bg-surface px-3 py-2 text-sm text-ink-900 has-[:checked]:border-ink-900">
            <input type="checkbox" className="mt-0.5" checked={value.includes(o.value)} onChange={() => toggle(o.value)} />
            <span>{o.label}{o.hint ? <span className="block text-xs text-ink-muted">{o.hint}</span> : null}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
