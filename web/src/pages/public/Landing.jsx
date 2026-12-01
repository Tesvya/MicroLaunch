import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { LuSparkles, LuWallet, LuShieldCheck, LuUserRound, LuSend, LuChartColumn, LuArrowRight, LuCircleCheck, LuGraduationCap, LuLaptop, LuAccessibility, LuHeartHandshake, LuBriefcase, LuClock } from 'react-icons/lu'
import { PublicLayout } from '../../components/layout/PublicLayout'
import { Button } from '../../components/ui/Button'

const FEATURES = [
  { icon: LuSparkles, title: 'Matches that explain themselves', body: 'Every recommendation shows a match score and why it fits: your skills, interests, schedule, and experience.' },
  { icon: LuSend, title: 'Apply in one place', body: 'Send a message and your resume or certificates, then follow each application from pending to approved.' },
  { icon: LuWallet, title: 'Track every peso', body: 'Log hours and earnings, see your monthly trend, and watch your progress toward your income goal.' },
  { icon: LuShieldCheck, title: 'Reviewed by real people', body: 'Employers are verified, IDs are checked automatically, and admins step in on reports, so listings and decisions can be trusted.' }
]
const STEPS = [
  { icon: LuUserRound, title: 'Build your profile', body: 'Tell us your skills, interests, and when you are free. It takes a few minutes.' },
  { icon: LuSparkles, title: 'Get matched', body: 'See side-hustles ranked for you, with a clear breakdown of each match.' },
  { icon: LuChartColumn, title: 'Apply and grow', body: 'Apply, get approved, submit proof of your work, and get paid by the employer. Your earnings are recorded automatically.' }
]
const GROUPS = [
  { icon: LuGraduationCap, label: 'Students' },
  { icon: LuLaptop, label: 'Freelancers' },
  { icon: LuAccessibility, label: 'Persons with disability' },
  { icon: LuHeartHandshake, label: 'Senior citizens' },
  { icon: LuBriefcase, label: 'Job seekers' },
  { icon: LuClock, label: 'Part-time workers' }
]

// Illustration of the product, built from the app's own styles (sample content, not real data)
const HeroPreview = () => (
  <div className="relative mx-auto w-full max-w-md" aria-hidden="true">
    <div className="absolute -inset-6 -z-10 rounded-[2rem] bg-amber-100/70 blur-2xl" />
    <div className="rounded-2xl border border-ink-faint/15 bg-surface p-5 shadow-xl shadow-ink-900/5 sm:pb-14">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Top match for you</p>
        <span className="rounded-full bg-success-100 px-2.5 py-1 text-xs font-medium text-success-600">Remote</span>
      </div>
      <div className="mt-4 flex items-center gap-4">
        <div className="relative h-16 w-16 shrink-0">
          <svg viewBox="0 0 36 36" className="h-16 w-16 -rotate-90"><circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="3.5" className="stroke-ink-900/8" /><circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="3.5" strokeLinecap="round" strokeDasharray="97.4" strokeDashoffset="12.7" className="stroke-success-600" /></svg>
          <span className="absolute inset-0 flex items-center justify-center text-sm font-semibold text-success-600">87%</span>
        </div>
        <div className="min-w-0">
          <p className="font-display font-semibold text-ink-900">Social Media Content Writer</p>
          <p className="text-sm text-ink-muted">&#8369;3,000&ndash;5,000 &middot; 10 hrs/week</p>
        </div>
      </div>
      <div className="mt-5 space-y-2.5">
        {[['Skills', 92], ['Interests', 85], ['Availability', 78]].map(([label, v]) => (
          <div key={label}>
            <div className="mb-1 flex justify-between text-xs"><span className="font-medium text-ink-900">{label}</span><span className="text-ink-muted">{v}%</span></div>
            <div className="h-1.5 rounded-full bg-ink-900/8"><div className="h-full rounded-full bg-amber-500" style={{ width: `${v}%` }} /></div>
          </div>
        ))}
      </div>
    </div>
    <div className="absolute -bottom-6 -left-4 hidden rounded-xl border border-ink-faint/15 bg-surface px-4 py-3 shadow-lg sm:block">
      <p className="text-xs text-ink-muted">This month</p>
      <p className="font-display text-lg font-semibold text-ink-900">&#8369;4,250 <span className="text-xs font-medium text-success-600">of &#8369;5,000 goal</span></p>
    </div>
  </div>
)

const Landing = () => {
  const { hash } = useLocation()
  useEffect(() => { if (hash) document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth' }) }, [hash])
  return (
    <PublicLayout>
      <section className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-20 pt-14 md:grid-cols-2 md:pt-20">
        <div>
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-100/60 px-3 py-1 text-xs font-medium text-ink-900"><LuSparkles className="h-3.5 w-3.5 text-amber-500" /> Side-hustle matching &amp; income planning</p>
          <h1 className="font-display text-4xl font-semibold leading-[1.1] tracking-tight text-ink-900 sm:text-5xl">Find side-hustles that fit your skills and your schedule</h1>
          <p className="mt-5 max-w-lg text-lg text-ink-muted">MICROLAUNCH matches you with flexible work, explains why each one fits, and helps you track what you earn.</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to="/register"><Button variant="accent" size="lg" className="w-full sm:w-auto">Create your free account <LuArrowRight className="h-4 w-4" /></Button></Link>
            <a href="#how-it-works"><Button variant="ghost" size="lg" className="w-full border border-ink-faint/30 sm:w-auto">See how it works</Button></a>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-muted">
            {['Free to use', 'Clear match scores', 'Verified employers'].map((t) => <li key={t} className="flex items-center gap-1.5"><LuCircleCheck className="h-4 w-4 text-success-600" /> {t}</li>)}
          </ul>
        </div>
        <HeroPreview />
      </section>

      <section id="features" className="scroll-mt-20 border-y border-ink-faint/15 bg-surface py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-wide text-amber-500">Features</p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink-900">Everything from finding work to getting paid</h2>
          </div>
          <div className="mt-12 grid gap-6 sm:grid-cols-2">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <div key={title} className="flex gap-4 rounded-2xl border border-ink-faint/15 bg-canvas p-6">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-ink-900"><Icon className="h-5 w-5 text-amber-500" /></span>
                <div><h3 className="font-semibold text-ink-900">{title}</h3><p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{body}</p></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-wide text-amber-500">How it works</p>
          <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink-900">Three steps to your next side-hustle</h2>
        </div>
        <ol className="mt-12 grid gap-6 md:grid-cols-3">
          {STEPS.map(({ icon: Icon, title, body }, i) => (
            <li key={title} className="rounded-2xl border border-ink-faint/15 bg-surface p-6 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-500 font-display text-sm font-semibold text-ink-900">{i + 1}</span>
                <Icon className="h-5 w-5 text-ink-muted" />
              </div>
              <h3 className="mt-4 font-semibold text-ink-900">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-20">
        <div className="rounded-3xl border border-ink-faint/15 bg-surface p-8 md:p-10">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-ink-900">Built for everyone looking for flexible income</h2>
          <ul className="mt-6 grid gap-3 sm:grid-cols-3">
            {GROUPS.map(({ icon: Icon, label }) => <li key={label} className="flex items-center gap-2.5 rounded-xl bg-canvas px-4 py-3 text-sm font-medium text-ink-900"><Icon className="h-4 w-4 shrink-0 text-amber-500" /> {label}</li>)}
          </ul>
        </div>
      </section>

      <section className="px-5 pb-20">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 rounded-3xl bg-ink-900 p-8 md:flex-row md:items-center md:p-12">
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">Ready to find your fit?</h2>
            <p className="mt-2 text-white/70">Create a free account and get your first matches today.</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link to="/register"><Button variant="accent" size="lg" className="w-full sm:w-auto">Get started</Button></Link>
            <Link to="/contact"><Button size="lg" className="w-full border border-white/20 bg-transparent hover:bg-white/10 sm:w-auto">Contact us</Button></Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  )
}
export default Landing
