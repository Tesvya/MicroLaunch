import fs from 'fs'
import zlib from 'zlib'
import path from 'path'
import { fileURLToPath } from 'url'

// Address suggestions from a bundled list of Philippine cities, municipalities and barangays (see scripts/build-places.mjs).
// Nothing the user types leaves the server here. The matcher works on the LAST words typed, so a full line such as
// "Blk 4 Lot 2 Mabini St, San Jos" still suggests "San Jose, ..." and tells the client which part of the text to replace.

const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'data', 'ph-places.json.gz')
const NOISE = new Set(['brgy', 'brgy.', 'barangay', 'bgy', 'bgy.', 'the', 'municipality'])

export const normalize = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ñ/g, 'n').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim()
const tokensOf = (s) => normalize(s).split(' ').filter(Boolean)
const meaningful = (tokens) => tokens.filter((t) => !NOISE.has(t))

let index = null
export const loadIndex = (file = FILE) => {
  const data = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8'))
  const rows = []
  for (const [name, province, isCity] of data.cities) {
    rows.push({ kind: isCity ? 'city' : 'municipality', name, province, parent: '', label: `${name}, ${province}`, nameTokens: meaningful(tokensOf(name)), all: meaningful(tokensOf(`${name} ${province}`)) })
  }
  for (const [name, city, province] of data.barangays) {
    rows.push({ kind: 'barangay', name, province, parent: city, label: `Brgy. ${name}, ${city}, ${province}`, nameTokens: meaningful(tokensOf(name)), all: meaningful(tokensOf(`${name} ${city} ${province}`)) })
  }
  return rows
}
const getIndex = () => (index ||= loadIndex())

const startsWithToken = (tokens, q) => tokens.some((t) => t.startsWith(q))

/** Score one row against the typed window (array of normalized tokens). 0 = no match. */
const score = (row, w) => {
  const last = w[w.length - 1]
  for (const t of w.slice(0, -1)) if (!row.all.includes(t) && !startsWithToken(row.all, t)) return 0
  if (!startsWithToken(row.all, last)) return 0
  let s = 1
  const nameStr = row.nameTokens.join(' '), wStr = w.join(' ')
  if (nameStr === wStr) s += 6
  else if (nameStr.startsWith(wStr)) s += 5
  else if (w.every((t) => startsWithToken(row.nameTokens, t))) s += 3
  if (row.kind === 'city') s += 2; else if (row.kind === 'municipality') s += 1
  return s
}

/**
 * suggest("12 Mabini St, San Jos") -> { from: 17, suggestions: [{ label, value, kind }] }
 * `from` is where the matched words start in the text, so the client replaces text.slice(from) with `value`.
 */
export const suggest = (text, { limit = 8 } = {}) => {
  const raw = String(text || '').slice(0, 200)
  const comma = raw.lastIndexOf(',')
  const segStart = comma + 1
  const segment = raw.slice(segStart)
  if (!segment.trim()) return { from: raw.length, suggestions: [] }
  // Words of the last comma-separated part, with their positions in the original text
  const words = [...segment.matchAll(/\S+/g)].map((m) => ({ text: m[0], at: segStart + m.index }))
  if (normalize(segment).replace(/ /g, '').length < 2) return { from: raw.length, suggestions: [] }
  const rows = getIndex()
  // Try the longest trailing window first ("san jose pagadian"), then shorter ones; the first window with results wins.
  for (let size = Math.min(5, words.length); size >= 1; size--) {
    const win = words.slice(words.length - size)
    const w = meaningful(tokensOf(win.map((x) => x.text).join(' ')))
    if (!w.length || w.join('').length < 2) continue
    const scored = []
    for (const row of rows) { const sc = score(row, w); if (sc) scored.push([sc, row]) }
    if (!scored.length) continue
    scored.sort((a, b) => b[0] - a[0] || a[1].label.length - b[1].label.length || a[1].label.localeCompare(b[1].label))
    const seen = new Set(), out = []
    for (const [, row] of scored) { if (seen.has(row.label)) continue; seen.add(row.label); out.push({ label: row.label, value: row.label, kind: row.kind }); if (out.length >= limit) break }
    return { from: win[0].at, suggestions: out }
  }
  return { from: raw.length, suggestions: [] }
}

/** Optional street-level provider (Photon-compatible, e.g. a self-hosted instance). Off unless PLACES_PROVIDER_URL is set. */
export const providerSuggest = async (text, { url = process.env.PLACES_PROVIDER_URL, timeoutMs = 1500, limit = 5 } = {}) => {
  if (!url) return []
  try {
    const u = new URL(url); u.searchParams.set('q', text); u.searchParams.set('limit', String(limit)); u.searchParams.set('lang', 'en')
    if (!u.searchParams.has('bbox')) u.searchParams.set('bbox', '116.9,4.5,126.7,21.2') // Philippines
    const res = await fetch(u, { signal: AbortSignal.timeout(timeoutMs) })
    if (!res.ok) return []
    const body = await res.json()
    return (body.features || []).map((f) => {
      const p = f.properties || {}
      const parts = [p.name, p.housenumber && p.street ? `${p.housenumber} ${p.street}` : p.street, p.district || p.suburb, p.city || p.county, p.state].filter(Boolean)
      const label = [...new Set(parts)].join(', ')
      return label ? { label, value: label, kind: 'street' } : null
    }).filter(Boolean).slice(0, limit)
  } catch { return [] }
}
