import { useState, useEffect } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { LuLayoutDashboard, LuSparkles, LuWallet, LuStar, LuUser, LuLogOut, LuUsers, LuBriefcase, LuGauge, LuClipboardList, LuBell, LuFileText, LuActivity, LuMenu, LuX, LuReceipt, LuHeart, LuBadgeCheck, LuShieldCheck, LuTriangleAlert } from 'react-icons/lu'
import { FAVORITE } from '../../shared/labels'
import { useAuth } from '../../hooks/useAuth.hook'
import { useAuthStore } from '../../store/auth/auth.store'
import { useNotificationsStore } from '../../store/user/notifications.store'
import { NotificationBell } from './NotificationBell'

const USER_NAV = [
    { to: '/app/recommendations', label: 'Recommendations', icon: LuSparkles },
    { to: '/app/explore', label: 'Browse Side-Hustles', icon: LuBriefcase },
    { to: '/app/favorites', label: FAVORITE.navLabel, icon: LuHeart },
    { to: '/app/applications', label: 'My Applications', icon: LuClipboardList },
    { to: '/app/income', label: 'Income Tracker', icon: LuWallet },
    { to: '/app/transactions', label: 'Transactions', icon: LuReceipt },
    { to: '/app/ratings', label: 'My Ratings', icon: LuStar },
    { to: '/app/reports', label: 'Report a Problem', icon: LuTriangleAlert },
    { to: '/app/notifications', label: 'Notifications', icon: LuBell },
    { to: '/app/profile', label: 'My Profile', icon: LuUser }
]
const EMPLOYER_NAV = [
    { to: '/employer/dashboard', label: 'Overview', icon: LuGauge },
    { to: '/employer/business', label: 'My Business', icon: LuBadgeCheck },
    { to: '/employer/listings', label: 'My Listings', icon: LuBriefcase },
    { to: '/employer/applicants', label: 'Applicants & Work', icon: LuClipboardList },
    { to: '/employer/payments', label: 'Payments', icon: LuReceipt },
    { to: '/employer/reports', label: 'Report a Problem', icon: LuFileText },
    { to: '/employer/notifications', label: 'Notifications', icon: LuBell }
]
const ADMIN_NAV = [
    { to: '/admin/dashboard', label: 'Overview', icon: LuGauge },
    { to: '/admin/employers', label: 'Employer Verification', icon: LuBadgeCheck },
    { to: '/admin/id-verification', label: 'ID Verification', icon: LuShieldCheck },
    { to: '/admin/listings', label: 'Listing Moderation', icon: LuBriefcase },
    { to: '/admin/disputes', label: 'Disputes', icon: LuTriangleAlert },
    { to: '/admin/applications', label: 'Applications (view)', icon: LuClipboardList },
    { to: '/admin/transactions', label: 'Transactions (view)', icon: LuReceipt },
    { to: '/admin/users', label: 'Manage Users', icon: LuUsers },
    { to: '/admin/reports', label: 'Reports', icon: LuFileText },
    { to: '/admin/activity-logs', label: 'Activity Logs', icon: LuActivity },
    { to: '/admin/notifications', label: 'Notifications', icon: LuBell }
]

const Sidebar = ({ variant, user, unreadCount, onLogout, onClose }) => {
    const navItems = variant === 'admin' ? ADMIN_NAV : variant === 'employer' ? EMPLOYER_NAV : USER_NAV
    return (
        <div className="flex h-full flex-col border-r border-ink-faint/15 bg-surface px-4 py-6">
            <div className="mb-8 flex items-center justify-between px-2">
                <div className="flex items-center gap-2"><LuLayoutDashboard className="h-5 w-5 text-amber-500" /><span className="font-display text-lg font-semibold text-ink-900">MICROLAUNCH</span></div>
                {onClose ? <button onClick={onClose} className="text-ink-muted hover:text-ink-900 md:hidden"><LuX className="h-5 w-5" /></button> : null}
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto">
                {navItems.map(({ to, label, icon: Icon }) => (
                    <NavLink key={to} to={to} onClick={onClose} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${isActive ? 'bg-ink-900 text-white' : 'text-ink-muted hover:bg-ink-900/5 hover:text-ink-900'}`}>
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="flex-1">{label}</span>
                        {to.endsWith('/notifications') && unreadCount > 0 ? <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-xs font-semibold text-ink-900">{unreadCount > 9 ? '9+' : unreadCount}</span> : null}
                    </NavLink>
                ))}
            </nav>
            <div className="border-t border-ink-faint/15 pt-4">
                <div className="mb-3 px-2"><p className="truncate text-sm font-medium text-ink-900">{user?.name}</p><p className="truncate text-xs text-ink-muted">{user?.email}</p></div>
                <button onClick={onLogout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink-muted transition-colors hover:bg-danger-100 hover:text-danger-600"><LuLogOut className="h-4 w-4" />Log out</button>
            </div>
        </div>
    )
}

export const DashboardLayout = ({ variant = 'user' }) => {
    const { user } = useAuth()
    const logout = useAuthStore((s) => s.logout)
    const navigate = useNavigate()
    const [mobileOpen, setMobileOpen] = useState(false)
    const { unreadCount, poll, reset } = useNotificationsStore()

    // Keep the bell live: poll every 20s while the tab is visible, and refresh the moment the user returns to it.
    useEffect(() => {
        const tick = () => { if (document.visibilityState === 'visible') poll().catch(() => {}) }
        tick()
        const interval = setInterval(tick, 20000)
        document.addEventListener('visibilitychange', tick)
        return () => { clearInterval(interval); document.removeEventListener('visibilitychange', tick); reset() }
    }, [variant, user?._id || user?.id || user?.email])

    const handleLogout = async () => { await logout(); navigate('/login', { replace: true }) }

    return (
        <div className="flex min-h-screen bg-canvas">
            <aside className="hidden w-64 shrink-0 md:block"><div className="sticky top-0 h-screen"><Sidebar variant={variant} user={user} unreadCount={unreadCount} onLogout={handleLogout} /></div></aside>
            {mobileOpen ? (
                <div className="fixed inset-0 z-40 md:hidden">
                    <div className="absolute inset-0 bg-ink-900/30" onClick={() => setMobileOpen(false)} />
                    <div className="absolute left-0 top-0 h-full w-64 shadow-xl"><Sidebar variant={variant} user={user} unreadCount={unreadCount} onLogout={handleLogout} onClose={() => setMobileOpen(false)} /></div>
                </div>
            ) : null}
            <div className="flex flex-1 flex-col">
                <header className="flex items-center gap-3 border-b border-ink-faint/15 bg-surface px-4 py-4 md:hidden">
                    <button onClick={() => setMobileOpen(true)} className="text-ink-muted hover:text-ink-900"><LuMenu className="h-5 w-5" /></button>
                    <div className="flex flex-1 items-center gap-2"><LuLayoutDashboard className="h-4 w-4 text-amber-500" /><span className="font-display font-semibold text-ink-900">MICROLAUNCH</span></div>
                    <NotificationBell />
                </header>
                <div className="hidden items-center justify-end px-8 pt-5 md:flex"><NotificationBell /></div>
                <main className="flex-1 px-4 py-6 md:px-8 md:pb-8 md:pt-4"><Outlet /></main>
            </div>
        </div>
    )
}
