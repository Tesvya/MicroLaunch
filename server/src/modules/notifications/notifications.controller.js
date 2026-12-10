import Notification from './models/notification.model.js'
import User from '../auth/models/user.model.js'
import Role from '../auth/models/role.model.js'
export const createNotification = async ({ userId, notificationType, title, message, link = '' }) => { try { return await Notification.create({ userId, notificationType, title, message, link }) } catch (error) { console.error('[Notifications] Failed:', error.message); return null } }
// Tell every administrator that something needs their attention (one entry each, never blocks the caller).
export const notifyAdmins = async ({ title, message, link = '', notificationType = 'SYSTEM' }) => {
    try {
        const role = await Role.findOne({ name: 'ADMIN' }).select('_id')
        if (!role) return
        const admins = await User.find({ roleId: role._id }).select('_id')
        if (admins.length) await Notification.insertMany(admins.map((a) => ({ userId: a._id, notificationType, title, message, link })))
    } catch (error) { console.error('[Notifications] notifyAdmins failed:', error.message) }
}
export const getMyNotifications = async (req, res) => { try { return res.status(200).json({ properties: { notifications: await Notification.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100)) } }) } catch (error) { return res.status(500).json({ message: error.message }) } }
export const getUnreadCount = async (req, res) => { try { return res.status(200).json({ properties: { count: await Notification.countDocuments({ userId: req.user._id, isRead: false }) } }) } catch (error) { return res.status(500).json({ message: error.message }) } }
export const markAsRead = async (req, res) => { try { await Notification.findOneAndUpdate({ _id: req.params.id, userId: req.user._id }, { $set: { isRead: true } }); return res.status(200).json({ message: 'Marked as read' }) } catch (error) { return res.status(500).json({ message: error.message }) } }
export const markAllAsRead = async (req, res) => { try { await Notification.updateMany({ userId: req.user._id, isRead: false }, { $set: { isRead: true } }); return res.status(200).json({ message: 'All marked as read' }) } catch (error) { return res.status(500).json({ message: error.message }) } }
export const deleteNotification = async (req, res) => { try { await Notification.findOneAndDelete({ _id: req.params.id, userId: req.user._id }); return res.status(200).json({ message: 'Deleted' }) } catch (error) { return res.status(500).json({ message: error.message }) } }
