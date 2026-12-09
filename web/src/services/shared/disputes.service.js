import { apiInstance } from '../../api/_base_.js'
export const createDispute = async (data) => apiInstance.post('disputes', data)
export const listMyDisputes = async () => apiInstance.get('disputes/me')
