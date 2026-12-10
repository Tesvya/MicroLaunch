import { create } from 'zustand'
import { toast } from 'sonner'
import { getMyNotifications, getUnreadCount, markAsRead, markAllAsRead, deleteNotification } from '../../services/user/notifications.service'
export const useNotificationsStore = create((set, get) => ({
  notifications: [], unreadCount: 0, isLoading: false, primed: false,
  fetchNotifications: async (limit) => { set({ isLoading: true }); try { const r = await getMyNotifications(limit); set({ notifications: r.data?.properties?.notifications || [] }); return r } finally { set({ isLoading: false }) } },
  fetchUnreadCount: async () => { const r = await getUnreadCount(); set({ unreadCount: r.data?.properties?.count || 0 }); return r },
  // Called on a timer and when the tab regains focus. A rise in the unread count pops a toast for the newest item.
  poll: async () => {
    const before = get().unreadCount, wasPrimed = get().primed
    const r = await getUnreadCount(); const count = r.data?.properties?.count || 0
    set({ unreadCount: count, primed: true })
    if (!wasPrimed || count <= before) return
    const list = (await getMyNotifications(10)).data?.properties?.notifications || []
    set({ notifications: list })
    const newest = list.find((n) => !n.isRead)
    if (newest) toast(newest.title, { description: newest.message })
  },
  markRead: async (id) => { const n = get().notifications.find((x) => x._id === id); if (n?.isRead) return; await markAsRead(id); set({ notifications: get().notifications.map((x) => x._id === id ? { ...x, isRead: true } : x), unreadCount: Math.max(0, get().unreadCount - 1) }) },
  markAllRead: async () => { await markAllAsRead(); set({ notifications: get().notifications.map((n) => ({ ...n, isRead: true })), unreadCount: 0 }) },
  remove: async (id) => { await deleteNotification(id); const removed = get().notifications.find((n) => n._id === id); set({ notifications: get().notifications.filter((n) => n._id !== id), unreadCount: removed && !removed.isRead ? Math.max(0, get().unreadCount - 1) : get().unreadCount }) },
  reset: () => set({ notifications: [], unreadCount: 0, primed: false })
}))
