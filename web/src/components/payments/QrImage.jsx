import { useEffect, useState } from 'react'

/** Shows a private QR image. `load` returns an axios response with a blob; `version` reloads it when the image changes. */
export const QrImage = ({ load, version = '', alt, className = '', width, height }) => {
  const [src, setSrc] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let url = ''; let alive = true
    setFailed(false)
    load().then((r) => { if (!alive) return; url = URL.createObjectURL(r.data); setSrc(url) }).catch(() => { if (alive) { setSrc(''); setFailed(true) } })
    return () => { alive = false; if (url) URL.revokeObjectURL(url) }
  }, [version])
  if (failed) return <span className="px-3 text-center text-xs text-ink-muted">The QR image could not be loaded.</span>
  return src ? <img src={src} alt={alt} width={width} height={height} className={className} /> : <span className="px-3 text-center text-xs text-ink-muted">Loading…</span>
}
