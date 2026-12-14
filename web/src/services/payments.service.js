import { apiInstance } from '../api/_base_.js'
// The QR demo "approval page" is opened on the payer's phone, so these calls need no login.
export const getDemoPayment = async (token) => apiInstance.get(`payments/demo/${token}`)
export const confirmDemoPayment = async (token) => apiInstance.post(`payments/demo/${token}/confirm`)
export const declineDemoPayment = async (token) => apiInstance.post(`payments/demo/${token}/decline`)
