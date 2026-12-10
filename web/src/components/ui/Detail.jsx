import { LuCheck, LuX, LuCircle } from 'react-icons/lu'

export const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || '?'
const AVATAR_TONES = ['bg-amber-100 text-amber-500', 'bg-success-100 text-success-600', 'bg-ink-900/10 text-ink-900', 'bg-danger-100 text-danger-600']
export const Avatar = ({ name, size = 'md' }) => {
  const tone = AVATAR_TONES[[...(name || '?')].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_TONES.length]
  return <span className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${tone} ${size === 'lg' ? 'h-12 w-12 text-base' : 'h-10 w-10 text-sm'}`}>{initials(name)}</span>
}

/** A titled block inside an expanded card. */
export const Section = ({ title, icon: Icon, children, className = '' }) => (
  <section className={className}>
    <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">{Icon ? <Icon className="h-3.5 w-3.5" /> : null}{title}</h4>
    {children}
  </section>
)

/** Label / value pairs in a tidy grid. Items with no value are skipped. */
export const InfoGrid = ({ items, cols = 2 }) => (
  <dl className={`grid gap-x-6 gap-y-3 ${cols === 1 ? '' : 'sm:grid-cols-2'}`}>
    {items.filter((i) => i.value !== undefined && i.value !== null && i.value !== '').map((i) => (
      <div key={i.label} className={i.wide ? 'sm:col-span-2' : ''}><dt className="text-xs text-ink-muted">{i.label}</dt><dd className="mt-0.5 text-sm text-ink-900">{i.value}</dd></div>
    ))}
  </dl>
)

export const Chips = ({ items, empty = '—' }) => (Array.isArray(items) && items.length
  ? <div className="flex flex-wrap gap-1.5">{items.map((s) => <span key={s} className="rounded-full bg-ink-900/5 px-2.5 py-1 text-xs font-medium text-ink-900">{s}</span>)}</div>
  : <span className="text-sm text-ink-muted">{empty}</span>)

/** Quoted message from one person to another. */
export const Quote = ({ children, tone = 'neutral', title }) => {
  const tones = { neutral: 'border-ink-faint/20 bg-canvas', success: 'border-success-600/25 bg-success-100/40', danger: 'border-danger-600/25 bg-danger-100/40', amber: 'border-amber-500/30 bg-amber-100/40' }
  return <div className={`rounded-xl border px-4 py-3 ${tones[tone]}`}>{title ? <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-muted">{title}</p> : null}<p className="whitespace-pre-wrap text-sm text-ink-900">{children}</p></div>
}

/** Yes / no line used for automatic checks. */
export const CheckLine = ({ ok, children }) => (
  <li className="flex items-center gap-2 text-sm text-ink-900">
    <span className={`inline-flex h-5 w-5 items-center justify-center rounded-full ${ok ? 'bg-success-100 text-success-600' : 'bg-danger-100 text-danger-600'}`}>{ok ? <LuCheck className="h-3 w-3" /> : <LuX className="h-3 w-3" />}</span>{children}
  </li>
)

/** Where an application stands, from applying to payment. */
export const applicationSteps = (app) => {
  const st = app.applicationStatus, rank = { PENDING: 1, APPROVED: 2, SUBMITTED: 3, COMPLETED: 4 }[st] || 0
  const paid = app.payment?.status === 'SUCCESS'
  if (st === 'REJECTED' || st === 'CANCELLED') return [{ label: 'Applied', state: 'done' }, { label: st === 'REJECTED' ? 'Rejected' : 'Cancelled', state: 'failed' }]
  return [
    { label: 'Applied', state: 'done' },
    { label: 'Reviewed', state: rank >= 2 ? 'done' : 'current' },
    { label: 'Work submitted', state: rank >= 3 ? 'done' : rank === 2 ? 'current' : 'todo' },
    { label: 'Work verified', state: rank >= 4 ? 'done' : rank === 3 ? 'current' : 'todo' },
    { label: 'Paid', state: paid ? 'done' : rank >= 4 ? 'current' : 'todo' }
  ]
}

const DOT = { done: 'bg-success-600 text-white', current: 'bg-amber-500 text-ink-900 ring-4 ring-amber-100', todo: 'bg-ink-900/10 text-ink-faint', failed: 'bg-danger-600 text-white' }
export const Steps = ({ steps }) => (
  <ol className="flex w-full items-start">
    {steps.map((s, i) => (
      <li key={s.label} className="relative flex flex-1 flex-col items-center text-center">
        {i > 0 ? <span className={`absolute right-1/2 top-3 h-0.5 w-full -translate-y-1/2 ${s.state === 'todo' ? 'bg-ink-900/10' : s.state === 'failed' ? 'bg-danger-600' : 'bg-success-600'}`} aria-hidden="true" /> : null}
        <span className={`relative z-10 inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px] ${DOT[s.state]}`}>{s.state === 'done' ? <LuCheck className="h-3.5 w-3.5" /> : s.state === 'failed' ? <LuX className="h-3.5 w-3.5" /> : s.state === 'current' ? <LuCircle className="h-2.5 w-2.5 fill-current" /> : i + 1}</span>
        <span className={`mt-1.5 text-[11px] leading-tight ${s.state === 'todo' ? 'text-ink-faint' : s.state === 'failed' ? 'font-medium text-danger-600' : 'font-medium text-ink-900'}`}>{s.label}</span>
      </li>
    ))}
  </ol>
)
