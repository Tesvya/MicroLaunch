import { EXPERIENCE_LEVELS, levelOf } from '../../shared/experience'

/** Says in plain words what the chosen level means, with a "what counts" list of all four. audience: 'worker' (profile) or 'listing' (what a job asks for). */
export const ExperienceGuide = ({ value, audience = 'worker' }) => (
  <div className="mt-2 rounded-xl border border-ink-faint/20 bg-canvas px-3 py-2.5 text-xs text-ink-muted">
    <p><span className="font-semibold text-ink-900">{levelOf(value).label}:</span> {levelOf(value)[audience]}</p>
    <details className="mt-1.5">
      <summary className="cursor-pointer font-medium text-ink-900">What counts as each level?</summary>
      <ul className="mt-1.5 space-y-1.5">
        {EXPERIENCE_LEVELS.map((l) => <li key={l.value}><span className="font-semibold text-ink-900">{l.label}</span> &ndash; {l[audience]}</li>)}
      </ul>
      {audience === 'worker' ? <p className="mt-1.5">Think about the kind of work you want to do. Choose the lower level if you are unsure.</p> : null}
    </details>
  </div>
)
