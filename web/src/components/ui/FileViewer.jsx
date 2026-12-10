import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { LuX, LuDownload, LuChevronLeft, LuChevronRight, LuFileText, LuLoader, LuZoomIn, LuZoomOut } from 'react-icons/lu'
import { toast } from 'sonner'
import { kindOf, canPreview, KIND_LABEL, loadFileUrl, saveFile, prettySize, errorMessage, extOf } from './fileUtils'

const MAX_CHARS = 200000
/** Plain text and CSV, shown as-is (never interpreted as HTML). */
const TextPreview = ({ url }) => {
  const [text, setText] = useState(null)
  useEffect(() => { let alive = true; fetch(url).then((r) => r.text()).then((t) => alive && setText(t)).catch(() => alive && setText('')); return () => { alive = false } }, [url])
  if (text === null) return <div className="flex h-full items-center justify-center text-white/80"><LuLoader className="h-6 w-6 animate-spin" /></div>
  return <pre className="h-full w-full overflow-auto whitespace-pre-wrap break-words bg-white p-5 font-mono text-sm text-ink-900">{text.length > MAX_CHARS ? `${text.slice(0, MAX_CHARS)}\n\n… preview shortened, download the file to read the rest.` : text || '(empty file)'}</pre>
}

/** Full-screen preview of one of several files. Images, PDFs and text files are shown here; every file can still be downloaded. */
export const FileViewer = ({ files, startIndex = 0, fetchFile, onClose }) => {
  const [index, setIndex] = useState(startIndex)
  const [url, setUrl] = useState(null)
  const [state, setState] = useState('loading') // loading | ready | error
  const [zoom, setZoom] = useState(false)
  const file = files[index]
  const kind = kindOf(file)

  useEffect(() => {
    setZoom(false)
    if (!canPreview(file)) { setState('ready'); setUrl(null); return }
    let alive = true
    setState('loading'); setUrl(null)
    loadFileUrl(file, fetchFile).then((u) => { if (alive) { setUrl(u); setState('ready') } }).catch(() => { if (alive) setState('error') })
    return () => { alive = false }
  }, [index, file?.fileId])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') setIndex((i) => Math.min(files.length - 1, i + 1))
      if (e.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1))
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [files.length, onClose])

  const download = async () => { try { await saveFile(file, fetchFile) } catch (e) { toast.error(await errorMessage(e, 'Could not download this file')) } }
  const nav = 'absolute top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2 text-ink-900 shadow hover:bg-white disabled:hidden'

  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col bg-black/80" role="dialog" aria-modal="true" aria-label={`Preview of ${file.originalName}`} onClick={onClose}>
      <div className="flex items-center gap-3 bg-ink-900 px-4 py-3 text-white" onClick={(e) => e.stopPropagation()}>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{file.originalName}</p>
          <p className="text-xs text-white/60">{extOf(file.originalName).toUpperCase()} &middot; {prettySize(file.size)}{files.length > 1 ? ` · file ${index + 1} of ${files.length}` : ''}</p>
        </div>
        {kind === 'image' && state === 'ready' ? <button type="button" onClick={() => setZoom((z) => !z)} className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 px-3 py-1.5 text-xs font-medium hover:bg-white/10">{zoom ? <><LuZoomOut className="h-4 w-4" /> Fit to screen</> : <><LuZoomIn className="h-4 w-4" /> Full size</>}</button> : null}
        <button type="button" onClick={download} className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-ink-900 hover:bg-amber-400"><LuDownload className="h-4 w-4" /> Download</button>
        <button type="button" onClick={onClose} aria-label="Close preview" className="rounded-lg p-1.5 hover:bg-white/10"><LuX className="h-5 w-5" /></button>
      </div>
      <div className="relative min-h-0 flex-1" onClick={(e) => e.stopPropagation()}>
        {state === 'loading' ? <div className="flex h-full items-center justify-center text-white/80"><LuLoader className="h-6 w-6 animate-spin" /></div> : null}
        {state === 'error' ? <div className="flex h-full items-center justify-center px-6 text-center text-sm text-white/80">This file could not be loaded. Try the Download button.</div> : null}
        {state === 'ready' && kind === 'image' ? (
          <div className={`h-full w-full overflow-auto ${zoom ? '' : 'flex items-center justify-center'} p-4`} onClick={onClose}>
            <img src={url} alt={file.originalName} onClick={(e) => { e.stopPropagation(); setZoom((z) => !z) }} className={zoom ? 'max-w-none cursor-zoom-out' : 'max-h-full max-w-full cursor-zoom-in rounded-lg object-contain shadow-2xl'} />
          </div>
        ) : null}
        {state === 'ready' && kind === 'pdf' ? <iframe title={file.originalName} src={url} className="h-full w-full bg-white" /> : null}
        {state === 'ready' && kind === 'text' ? <TextPreview url={url} /> : null}
        {state === 'ready' && !canPreview(file) ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center text-white">
            <LuFileText className="h-12 w-12 text-white/60" />
            <p className="text-sm">{KIND_LABEL[kind] || 'This file'} files can&rsquo;t be previewed in the browser.</p>
            <button type="button" onClick={download} className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-ink-900 hover:bg-amber-400"><LuDownload className="h-4 w-4" /> Download to open it</button>
          </div>
        ) : null}
        <button type="button" aria-label="Previous file" disabled={index === 0} onClick={() => setIndex(index - 1)} className={`${nav} left-3`}><LuChevronLeft className="h-5 w-5" /></button>
        <button type="button" aria-label="Next file" disabled={index === files.length - 1} onClick={() => setIndex(index + 1)} className={`${nav} right-3`}><LuChevronRight className="h-5 w-5" /></button>
      </div>
    </div>,
    document.body
  )
}
