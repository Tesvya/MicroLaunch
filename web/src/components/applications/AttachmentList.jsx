import { useEffect, useState } from 'react'
import { LuDownload, LuEye, LuFileText, LuFile, LuFileSpreadsheet, LuPresentation, LuLoader } from 'react-icons/lu'
import { toast } from 'sonner'
import { downloadAttachment } from '../../services/user/applications.service'
import { FileViewer } from '../ui/FileViewer'
import { kindOf, canPreview, loadFileUrl, saveFile, prettySize, errorMessage, extOf } from '../ui/fileUtils'

const ICONS = { pdf: LuFileText, doc: LuFileText, text: LuFileText, sheet: LuFileSpreadsheet, slides: LuPresentation }

const Thumb = ({ file, fetchFile }) => {
  const kind = kindOf(file)
  const [url, setUrl] = useState(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (kind !== 'image') return
    let alive = true
    loadFileUrl(file, fetchFile).then((u) => alive && setUrl(u)).catch(() => alive && setFailed(true))
    return () => { alive = false }
  }, [file.fileId])
  if (kind === 'image' && url) return <img src={url} alt="" className="h-full w-full object-contain p-1.5" />
  if (kind === 'image' && !failed) return <LuLoader className="h-5 w-5 animate-spin text-ink-faint" />
  const Icon = ICONS[kind] || LuFile
  return <div className="flex flex-col items-center gap-1 text-ink-muted"><Icon className="h-8 w-8" /><span className="rounded bg-ink-900/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide">{extOf(file.originalName) || 'file'}</span></div>
}

/** Files shown as preview cards. Click a card to look at it without downloading; the download button keeps working. */
export const AttachmentList = ({ attachments = [], emptyText = 'No files attached', download: fetchFile = downloadAttachment }) => {
  const [open, setOpen] = useState(null)
  if (!attachments.length) return <p className="text-xs text-ink-faint">{emptyText}</p>
  const save = async (e, f) => { e.stopPropagation(); try { await saveFile(f, fetchFile) } catch (err) { toast.error(await errorMessage(err, 'Could not download this file')) } }
  return (
    <>
      <ul className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(12rem,1fr))]">
        {attachments.map((f, i) => (
          <li key={f.fileId} className="group overflow-hidden rounded-xl border border-ink-faint/20 bg-surface transition-shadow hover:shadow-md">
            <button type="button" onClick={() => setOpen(i)} className="flex h-32 w-full items-center justify-center overflow-hidden bg-canvas" aria-label={`Preview ${f.originalName}`}>
              <Thumb file={f} fetchFile={fetchFile} />
            </button>
            <div className="flex items-center gap-2 px-3 py-2">
              <button type="button" onClick={() => setOpen(i)} className="min-w-0 flex-1 text-left">
                <p className="truncate text-sm font-medium text-ink-900" title={f.originalName}>{f.originalName}</p>
                <p className="text-xs text-ink-muted">{prettySize(f.size)}</p>
              </button>
              {canPreview(f) ? <button type="button" onClick={() => setOpen(i)} className="rounded-lg p-1.5 text-ink-muted hover:bg-ink-900/5 hover:text-ink-900" aria-label={`Preview ${f.originalName}`} title="Preview"><LuEye className="h-4 w-4" /></button> : null}
              <button type="button" onClick={(e) => save(e, f)} className="rounded-lg p-1.5 text-ink-muted hover:bg-ink-900/5 hover:text-ink-900" aria-label={`Download ${f.originalName}`} title="Download"><LuDownload className="h-4 w-4" /></button>
            </div>
          </li>
        ))}
      </ul>
      {open !== null ? <FileViewer files={attachments} startIndex={open} fetchFile={fetchFile} onClose={() => setOpen(null)} /> : null}
    </>
  )
}
