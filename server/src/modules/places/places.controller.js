import { suggest, providerSuggest } from './search.js'

// Small cache so repeated keystrokes and shared prefixes cost nothing.
const cache = new Map(), MAX = 500
const remember = (k, v) => { cache.set(k, v); if (cache.size > MAX) cache.delete(cache.keys().next().value) }

export const suggestPlaces = async (req, res) => {
    try {
        const q = String(req.query.q || '').trim().slice(0, 200)
        if (q.length < 2) return res.status(200).json({ properties: { from: q.length, suggestions: [] } })
        const key = q.toLowerCase()
        if (cache.has(key)) return res.status(200).json({ properties: cache.get(key) })
        const local = suggest(q)
        let suggestions = local.suggestions
        if (process.env.PLACES_PROVIDER_URL) {
            const extra = await providerSuggest(q)
            // Street-level results replace the whole text, so they only make sense if they come with their own start (0)
            if (extra.length) return res.status(200).json({ properties: { from: 0, suggestions: [...extra, ...(local.from === 0 ? suggestions : [])].slice(0, 8) } })
        }
        const body = { from: local.from, suggestions }
        remember(key, body)
        return res.status(200).json({ properties: body })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}
