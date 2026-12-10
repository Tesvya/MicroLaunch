// Shared helpers for showing files that the server only hands out to people allowed to see them.
const cache = new Map() // fileId -> object URL (files are small, so keeping them for the session is fine)

export const prettySize = (n = 0) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)
export const extOf = (name = '') => (name.includes('.') ? name.split('.').pop().toLowerCase() : '')
const IMAGE_MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' }
const KIND_BY_EXT = { pdf: 'pdf', txt: 'text', csv: 'text', doc: 'doc', docx: 'doc', odt: 'doc', xls: 'sheet', xlsx: 'sheet', ods: 'sheet', ppt: 'slides', pptx: 'slides' }
/** image | pdf | text can be previewed here; doc | sheet | slides are download-only (browsers cannot show them). */
export const kindOf = (f) => {
  const t = (f?.mimeType || '').toLowerCase(), e = extOf(f?.originalName)
  if (t.startsWith('image/') || IMAGE_MIME[e]) return 'image'
  return KIND_BY_EXT[e] || (t === 'application/pdf' ? 'pdf' : t.startsWith('text/') ? 'text' : 'other')
}
export const canPreview = (f) => ['image', 'pdf', 'text'].includes(kindOf(f))
export const KIND_LABEL = { doc: 'Document', sheet: 'Spreadsheet', slides: 'Presentation', other: 'File' }
const mimeFor = (f) => {
  const k = kindOf(f), e = extOf(f.originalName)
  if (k === 'image') return IMAGE_MIME[e] || f.mimeType || 'image/jpeg'
  if (k === 'pdf') return 'application/pdf'
  if (k === 'text') return e === 'csv' ? 'text/csv;charset=utf-8' : 'text/plain;charset=utf-8'
  return f.mimeType || 'application/octet-stream'
}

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
