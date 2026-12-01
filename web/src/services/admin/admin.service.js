import { apiInstance } from '../../api/_base_.js'
export const getPlatformOverview = async () => apiInstance.get('admin/overview')
export const listUsers = async () => apiInstance.get('admin/users')
export const setUserActiveStatus = async (id, isActive) => apiInstance.patch(`admin/users/${id}/status`, { isActive })
export const verifyUserEmail = async (id) => apiInstance.patch(`admin/users/${id}/verify-email`)
