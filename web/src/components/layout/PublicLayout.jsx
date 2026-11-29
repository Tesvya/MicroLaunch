import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { LuLayoutDashboard, LuMenu, LuX } from 'react-icons/lu'
import { Button } from '../ui/Button'

const NAV = [
  { to: '/#features', label: 'Features' },
  { to: '/#how-it-works', label: 'How it works' },
  { to: '/contact', label: 'Contact' }
]

export const Brand = () => (
  <Link to="/" className="flex items-center gap-2" aria-label="MICROLAUNCH home">
    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink-900"><LuLayoutDashboard className="h-4 w-4 text-amber-500" /></span>
    <span className="font-display text-lg font-semibold tracking-tight text-ink-900">MICROLAUNCH</span>
  </Link>
)

const Header = () => {
  const [open, setOpen] = useState(false)
  const link = 'rounded-lg px-3 py-2 text-sm font-medium text-ink-muted transition-colors hover:text-ink-900'
  return (
    <header className="sticky top-0 z-30 border-b border-ink-faint/15 bg-canvas/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
        <Brand />
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {NAV.map((n) => <a key={n.to} href={n.to} className={link}>{n.label}</a>)}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          <Link to="/login"><Button variant="ghost">Log in</Button></Link>
          <Link to="/register"><Button variant="accent">Get started</Button></Link>
        </div>
        <button type="button" className="rounded-lg p-2 text-ink-900 md:hidden" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <LuX className="h-5 w-5" /> : <LuMenu className="h-5 w-5" />}
        </button>
      </div>
      {open ? (
        <div className="border-t border-ink-faint/15 bg-canvas px-5 pb-5 md:hidden">
          <nav className="flex flex-col py-2" aria-label="Main">
            {NAV.map((n) => <a key={n.to} href={n.to} onClick={() => setOpen(false)} className="py-3 text-base font-medium text-ink-900">{n.label}</a>)}
          </nav>
          <div className="grid grid-cols-2 gap-2">
            <Link to="/login"><Button variant="ghost" className="w-full border border-ink-faint/30">Log in</Button></Link>
            <Link to="/register"><Button variant="accent" className="w-full">Get started</Button></Link>
          </div>
        </div>
      ) : null}
    </header>
  )
}

const Footer = () => (
  <footer className="border-t border-ink-faint/15 bg-surface">
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 sm:flex-row sm:items-start sm:justify-between">
      <div className="max-w-xs">
        <Brand />
        <p className="mt-3 text-sm text-ink-muted">Side-hustle matching and income planning for students, freelancers, PWDs, senior citizens, and anyone looking for flexible work.</p>
      </div>
      <nav className="flex flex-wrap gap-x-8 gap-y-3 text-sm" aria-label="Footer">
        <NavLink to="/contact" className="text-ink-muted hover:text-ink-900">Contact us</NavLink>
        <NavLink to="/terms" className="text-ink-muted hover:text-ink-900">Terms of Service</NavLink>
        <NavLink to="/login" className="text-ink-muted hover:text-ink-900">Log in</NavLink>
        <NavLink to="/register" className="text-ink-muted hover:text-ink-900">Create account</NavLink>
      </nav>
    </div>
    <div className="border-t border-ink-faint/15 py-5 text-center text-xs text-ink-faint">&copy; {new Date().getFullYear()} MICROLAUNCH. All rights reserved.</div>
  </footer>
)

export const PublicLayout = ({ children }) => (
  <div className="flex min-h-screen flex-col overflow-x-clip bg-canvas">
    <Header />
    <main className="flex-1">{children}</main>
    <Footer />
  </div>
)
