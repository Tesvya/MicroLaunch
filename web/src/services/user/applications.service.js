import { apiInstance } from '../../api/_base_.js'
// `data` is a FormData (message + files) from the apply form; a plain object also works (no files).
export const applyToSideHustle = async (data) => apiInstance.post('applications', data)
export const listMyApplications = async () => apiInstance.get('applications/me')
export const cancelApplication = async (id) => apiInstance.patch(`applications/${id}/cancel`)
export const submitWork = async (id, formData) => apiInstance.post(`applications/${id}/submit-work`, formData)
export const downloadAttachment = async (fileId) => apiInstance.get(`applications/files/${fileId}`, { responseType: 'blob' })

export const requestPayment = async (data) => apiInstance.post('payments/request', data)
