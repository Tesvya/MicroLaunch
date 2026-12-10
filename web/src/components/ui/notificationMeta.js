// Where a notification should take the reader, and how to show its age.
const FALLBACK = {
  USER: { APPLICATION: '/app/applications', PAYMENT: '/app/transactions', RECOMMENDATION: '/app/recommendations', SYSTEM: '/app/notifications' },
  EMPLOYER: { APPLICATION: '/employer/applicants', PAYMENT: '/employer/payments', RECOMMENDATION: '/employer/notifications', SYSTEM: '/employer/notifications' },
  ADMIN: { APPLICATION: '/admin/applications', PAYMENT: '/admin/transactions', RECOMMENDATION: '/admin/notifications', SYSTEM: '/admin/notifications' }
}
export const roleOf = (pathname = '') => (pathname.startsWith('/admin') ? 'ADMIN' : pathname.startsWith('/employer') ? 'EMPLOYER' : 'USER')
export const notificationLink = (n, role) => n.link || FALLBACK[role]?.[n.notificationType] || FALLBACK[role]?.SYSTEM
export const notificationsPage = (role) => (role === 'ADMIN' ? '/admin/notifications' : role === 'EMPLOYER' ? '/employer/notifications' : '/app/notifications')
export const timeAgo = (date) => {
  const s = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 1000))
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  if (s < 604800) return `${Math.floor(s / 86400)}d ago`
  return new Date(date).toLocaleDateString()
}
