import { apiInstance } from '../../api/_base_.js'
// Read-only monitoring
export const listAllTransactions = async () => apiInstance.get('payments/admin/all')
export const listAllApplications = async (status = '') => apiInstance.get('applications/admin/all', { params: status ? { status } : {} })
// ID verification (automatic OCR first, admin for the rest)
export const listIdVerifications = async (status = '') => apiInstance.get('profile/pwd-verification/admin/all', { params: status ? { status } : {} })
export const decideIdVerification = async (id, decision, reason) => apiInstance.patch(`profile/pwd-verification/${id}/decision`, { decision, reason })
export const downloadIdFile = async (fileId) => apiInstance.get(`profile/pwd-verification/files/${fileId}`, { responseType: 'blob' })
// Employer verification
export const listEmployers = async (status = '') => apiInstance.get('employers/admin/all', { params: status ? { status } : {} })
export const decideEmployer = async (id, decision, reason) => apiInstance.patch(`employers/${id}/decision`, { decision, reason })
// Listing moderation
export const listListingsAdmin = async () => apiInstance.get('side-hustles/admin/all')
export const moderateListing = async (id, action, reason) => apiInstance.patch(`side-hustles/${id}/moderate`, { action, reason })
// Disputes
export const listDisputes = async (status = '') => apiInstance.get('disputes/admin/all', { params: status ? { status } : {} })
export const resolveDispute = async (id, decision, resolution) => apiInstance.patch(`disputes/${id}/resolve`, { decision, resolution })
