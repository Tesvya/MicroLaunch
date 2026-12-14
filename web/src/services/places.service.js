import { apiInstance } from '../api/_base_.js'
// Address suggestions: { from, suggestions: [{ label, value, kind }] }. `from` is where the matched words start in the text.
export const suggestPlaces = async (q, signal) => apiInstance.get('places/suggest', { params: { q }, signal })
