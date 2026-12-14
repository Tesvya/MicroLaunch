import { apiInstance } from '../../api/_base_.js'
// Employers rate workers; workers only read what they received.
export const rateWorker = async (data) => apiInstance.post('ratings', data)
export const listMyRatings = async () => apiInstance.get('ratings/me')
export const getWorkerRatings = async (userId) => apiInstance.get(`ratings/worker/${userId}`)
