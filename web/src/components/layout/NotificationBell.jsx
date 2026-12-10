import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { LuBell, LuCheckCheck, LuInbox } from 'react-icons/lu'
import { useNotificationsStore } from '../../store/user/notifications.store'
import { notificationLink, notificationsPage, roleOf, timeAgo } from '../ui/notificationMeta'

const DOT = { APPLICATION: 'bg-success-600', PAYMENT: 'bg-ink-900', RECOMMENDATION: 'bg-amber-500', SYSTEM: 'bg-ink-faint' }

export const NotificationBell = () => {
  const { notifications, unreadCount, isLoading, fetchNotifications, markRead, markAllRead } = useNotificationsStore()
  const [open, setOpen] = useState(false)
  const box = useRef(null)
  const navigate = useNavigate()
  const role = roleOf(useLocation().pathname)

  useEffect(() => {
    if (!open) return
    fetchNotifications(8).catch(() => {})
    const away = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false) }
    const esc = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', away); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc) }
  }, [open])

  const go = async (n) => {
    setOpen(false)
    try { await markRead(n._id) } catch { /* reading state is best effort */ }
    navigate(notificationLink(n, role))
  }
  const recent = notifications.slice(0, 8)

  return (
    <div className="relative" ref={box}>
      <button onClick={() => setOpen((o) => !o)} aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'} aria-expanded={open}
        className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-ink-faint/20 bg-surface text-ink-muted transition-colors hover:border-ink-900/40 hover:text-ink-900">
        <LuBell className="h-5 w-5" />
        {unreadCount > 0 ? <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1 text-[11px] font-semibold text-ink-900 ring-2 ring-canvas">{unreadCount > 9 ? '9+' : unreadCount}</span> : null}
      </button>
      {open ? (
        <div className="absolute right-0 z-50 mt-2 w-[22rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-ink-faint/20 bg-surface shadow-xl">
          <div className="flex items-center justify-between border-b border-ink-faint/15 px-4 py-3">
            <p className="text-sm font-semibold text-ink-900">Notifications</p>
            {unreadCount > 0 ? <button onClick={() => markAllRead().catch(() => {})} className="flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink-900"><LuCheckCheck className="h-3.5 w-3.5" />Mark all read</button> : null}
          </div>
          <div className="max-h-96 overflow-y-auto">
            {isLoading && !recent.length ? <p className="px-4 py-6 text-center text-sm text-ink-muted">Loading…</p>
              : !recent.length ? <div className="px-4 py-8 text-center"><LuInbox className="mx-auto mb-2 h-6 w-6 text-ink-faint" /><p className="text-sm text-ink-muted">You're all caught up</p></div>
              : recent.map((n) => (
                <button key={n._id} onClick={() => go(n)} className={`flex w-full items-start gap-3 border-b border-ink-faint/10 px-4 py-3 text-left transition-colors last:border-0 hover:bg-ink-900/5 ${n.isRead ? '' : 'bg-amber-100/30'}`}>
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.isRead ? 'bg-transparent' : DOT[n.notificationType] || DOT.SYSTEM}`} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2"><span className={`truncate text-sm ${n.isRead ? 'text-ink-muted' : 'font-semibold text-ink-900'}`}>{n.title}</span><span className="shrink-0 text-[11px] text-ink-faint">{timeAgo(n.createdAt)}</span></span>
                    <span className="mt-0.5 line-clamp-2 block text-xs text-ink-muted">{n.message}</span>
                  </span>
                </button>
              ))}
          </div>
          <button onClick={() => { setOpen(false); navigate(notificationsPage(role)) }} className="w-full border-t border-ink-faint/15 px-4 py-2.5 text-center text-xs font-medium text-ink-muted hover:bg-ink-900/5 hover:text-ink-900">View all notifications</button>
        </div>
      ) : null}
    </div>
  )
}
