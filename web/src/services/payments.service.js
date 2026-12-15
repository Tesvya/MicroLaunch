import { apiInstance } from '../api/_base_.js'
// The QR demo "approval page" is opened on the payer's phone, so these calls need no login.
export const getDemoPayment = async (token) => apiInstance.get(`payments/demo/${token}`)
export const confirmDemoPayment = async (token) => apiInstance.post(`payments/demo/${token}/confirm`)
export const declineDemoPayment = async (token) => apiInstance.post(`payments/demo/${token}/decline`)

// The worker's own payment QR (employers scan it to pay)
export const getMyPaymentQr = async () => apiInstance.get('payments/qr/me')
export const saveMyPaymentQr = async (form) => apiInstance.put('payments/qr/me', form)
export const deleteMyPaymentQr = async () => apiInstance.delete('payments/qr/me')
// QR images are private, so they are fetched with the login cookie and shown from a temporary local URL
export const fetchPaymentQrImage = async (txId) => apiInstance.get(`payments/${txId}/qr`, { responseType: 'blob' })
export const fetchMyPaymentQrImage = async () => apiInstance.get('payments/qr/me/image', { responseType: 'blob' })
