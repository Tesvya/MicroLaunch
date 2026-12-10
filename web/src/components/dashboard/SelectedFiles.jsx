import { useEffect, useMemo, useState } from 'react'
import { LuX, LuEye, LuFileText, LuFile, LuFileSpreadsheet, LuPresentation } from 'react-icons/lu'
import { FileViewer } from '../ui/FileViewer'
import { kindOf, canPreview, prettySize, extOf } from '../ui/fileUtils'

const ICONS = { pdf: LuFileText, doc: LuFileText, text: LuFileText, sheet: LuFileSpreadsheet, slides: LuPresentation }

const Preview = ({ file }) => {
  const isImage = kindOf({ originalName: file.name, mimeType: file.type }) === 'image'
  const [url, setUrl] = useState(null)
  useEffect(() => { if (!isImage) return; const u = URL.createObjectURL(file); setUrl(u); return () => URL.revokeObjectURL(u) }, [file])
  if (isImage && url) return <img src={url} alt="" className="h-full w-full object-contain p-1" />
  const Icon = ICONS[kindOf({ originalName: file.name, mimeType: file.type })] || LuFile
  return <div className="flex flex-col items-center gap-1 text-ink-muted"><Icon className="h-7 w-7" /><span className="rounded bg-ink-900/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase">{extOf(file.name) || 'file'}</span></div>
}

/** Files the person has picked but not sent yet, shown as small previews so they can check them first. */
export const SelectedFiles = ({ files, onRemove }) => {
  const [open, setOpen] = useState(null)
  const items = useMemo(() => files.map((f) => ({ fileId: `local-${f.name}-${f.size}-${f.lastModified}`, originalName: f.name, mimeType: f.type, size: f.size })), [files])
  const byId = useMemo(() => new Map(items.map((it, i) => [it.fileId, files[i]])), [items, files])
  if (!files.length) return null
  return (
    <>
      <ul className="mt-3 grid gap-3 sm:grid-cols-3">
        {files.map((f, i) => (
          <li key={items[i].fileId} className="overflow-hidden rounded-xl border border-ink-faint/20 bg-surface">
            <div className="relative flex h-24 items-center justify-center bg-canvas">
              <button type="button" onClick={() => setOpen(i)} className="flex h-full w-full items-center justify-center overflow-hidden" aria-label={`Preview ${f.name}`}><Preview file={f} /></button>
              <button type="button" aria-label={`Remove ${f.name}`} onClick={() => onRemove(f)} className="absolute right-1.5 top-1.5 rounded-full bg-white/90 p-1 text-ink-900 shadow hover:text-danger-600"><LuX className="h-3.5 w-3.5" /></button>
            </div>
            <div className="flex items-center gap-1 px-2.5 py-1.5">
              <div className="min-w-0 flex-1"><p className="truncate text-xs font-medium text-ink-900" title={f.name}>{f.name}</p><p className="text-[11px] text-ink-muted">{prettySize(f.size)}</p></div>
              {canPreview({ originalName: f.name, mimeType: f.type }) ? <button type="button" onClick={() => setOpen(i)} className="rounded p-1 text-ink-muted hover:text-ink-900" aria-label={`Preview ${f.name}`}><LuEye className="h-4 w-4" /></button> : null}
            </div>
          </li>
        ))}
      </ul>
      {open !== null ? <FileViewer files={items} startIndex={open} fetchFile={async (id) => ({ data: byId.get(id) })} onClose={() => setOpen(null)} /> : null}
    </>
  )
}
