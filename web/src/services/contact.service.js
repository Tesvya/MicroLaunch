import { apiInstance } from '../api/_base_.js'
export const sendContactMessage = async (data) => apiInstance.post('contact', data)
