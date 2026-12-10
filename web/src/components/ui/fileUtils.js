// Shared helpers for showing files that the server only hands out to people allowed to see them.
const cache = new Map() // fileId -> object URL (files are small, so keeping them for the session is fine)

export const prettySize = (n = 0) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)
export const extOf = (name = '') => (name.includes('.') ? name.split('.').pop().toLowerCase() : '')
export const kindOf = (f) => {
  const t = (f?.mimeType || '').toLowerCase(), e = extOf(f?.originalName)
  if (t.startsWith('image/') || ['png', 'jpg', 'jpeg'].includes(e)) return 'image'
  if (t === 'application/pdf' || e === 'pdf') return 'pdf'
  return 'other' // Word files cannot be shown in the browser, so they are download-only
}
const mimeFor = (f) => (kindOf(f) === 'image' ? (extOf(f.originalName) === 'png' ? 'image/png' : 'image/jpeg') : kindOf(f) === 'pdf' ? 'application/pdf' : f.mimeType || 'application/octet-stream')

export const errorMessage = async (error, fallback) => {
  try { return JSON.parse(await error.response.data.text()).message || fallback } catch { return fallback }
}
/** Fetches a file once and returns a blob URL for it. */
export const loadFileUrl = async (f, fetchFile) => {
  if (cache.has(f.fileId)) return cache.get(f.fileId)
  const r = await fetchFile(f.fileId)
  const url = URL.createObjectURL(new Blob([r.data], { type: mimeFor(f) }))
  cache.set(f.fileId, url)
  return url
}
export const saveFile = async (f, fetchFile) => {
  const url = await loadFileUrl(f, fetchFile)
  const a = document.createElement('a'); a.href = url; a.download = f.originalName
  document.body.appendChild(a); a.click(); a.remove()
}
