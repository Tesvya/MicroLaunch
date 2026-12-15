const startsWith = (buf, bytes, at = 0) => bytes.every((b, i) => buf[at + i] === b)
const has = (buf, text) => buf.includes(text)
const OLE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]
const OOXML = 'application/vnd.openxmlformats-officedocument.'
const ODF = 'application/vnd.oasis.opendocument.'

/** What each purpose accepts. Scripts, archives, executables and SVG are never accepted anywhere. */
const ID_KINDS = ['pdf', 'png', 'jpg', 'doc', 'docx']
const BUSINESS_KINDS = ['pdf', 'png', 'jpg', 'webp', 'doc', 'docx']
const WORK_KINDS = ['pdf', 'png', 'jpg', 'webp', 'gif', 'doc', 'docx', 'odt', 'xls', 'xlsx', 'ods', 'ppt', 'pptx', 'txt', 'csv']
const QR_KINDS = ['png', 'jpg', 'webp']
export const SCOPES = { ID: ID_KINDS, BUSINESS: BUSINESS_KINDS, WORK: WORK_KINDS, QR: QR_KINDS }
export const SCOPE_LABEL = {
    ID: 'PDF, PNG, JPG or Word',
    BUSINESS: 'PDF, PNG, JPG, WebP or Word',
    QR: 'PNG, JPG or WebP image',
    WORK: 'PDF, images (PNG, JPG, WebP, GIF), Word, Excel, PowerPoint, OpenDocument, text or CSV'
}
export const unsupportedMessage = (name, scope = 'WORK') => `"${name}" is not a supported file. Attach ${SCOPE_LABEL[scope] || SCOPE_LABEL.WORK} files only.`

const isPlainText = (buffer) => {
    if (buffer.includes(0)) return false
    try { new TextDecoder('utf-8', { fatal: true }).decode(buffer) } catch { return false }
    return true
}

/** Identifies a file by its CONTENT (magic bytes), never by the name or type the browser claims. Returns null if not allowed for this purpose. */
export const detectFileType = (buffer, originalName = '', scope = 'WORK') => {
    if (!buffer || !buffer.length) return null
    const allowed = SCOPES[scope] || WORK_KINDS
    const ext = (originalName.split('.').pop() || '').toLowerCase()
    const kind = (() => {
        if (buffer.length >= 8) {
            if (startsWith(buffer, [0x25, 0x50, 0x44, 0x46, 0x2d])) return ['pdf', 'application/pdf']
            if (startsWith(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return ['png', 'image/png']
            if (startsWith(buffer, [0xff, 0xd8, 0xff])) return ['jpg', 'image/jpeg']
            if (startsWith(buffer, [0x52, 0x49, 0x46, 0x46]) && startsWith(buffer, [0x57, 0x45, 0x42, 0x50], 8)) return ['webp', 'image/webp']
            if (startsWith(buffer, [0x47, 0x49, 0x46, 0x38]) && (buffer[4] === 0x37 || buffer[4] === 0x39) && buffer[5] === 0x61) return ['gif', 'image/gif']
            // Office / OpenDocument files are zips; require their own main part so arbitrary zips/apks/jars are refused
            if (startsWith(buffer, [0x50, 0x4b, 0x03, 0x04])) {
                if (has(buffer, 'word/document.xml')) return ['docx', OOXML + 'wordprocessingml.document']
                if (has(buffer, 'xl/workbook.xml')) return ['xlsx', OOXML + 'spreadsheetml.sheet']
                if (has(buffer, 'ppt/presentation.xml')) return ['pptx', OOXML + 'presentationml.presentation']
                if (has(buffer, ODF + 'text')) return ['odt', ODF + 'text']
                if (has(buffer, ODF + 'spreadsheet')) return ['ods', ODF + 'spreadsheet']
                return null
            }
            // Old binary Office files share one container, so the extension decides which one it claims to be
            if (startsWith(buffer, OLE)) {
                if (ext === 'doc') return ['doc', 'application/msword']
                if (ext === 'xls') return ['xls', 'application/vnd.ms-excel']
                if (ext === 'ppt') return ['ppt', 'application/vnd.ms-powerpoint']
                return null
            }
        }
        // Text has no signature: it must be named .txt/.csv AND really be UTF-8 text without binary bytes
        if ((ext === 'txt' || ext === 'csv') && isPlainText(buffer)) return ext === 'csv' ? ['csv', 'text/csv'] : ['txt', 'text/plain']
        return null
    })()
    if (!kind || !allowed.includes(kind[0])) return null
    return { mimeType: kind[1], kind: kind[0] }
}

/** Safe display name: no paths, no control/markup characters, UTF-8 repaired (multer may hand us latin1-mangled names). */
export const cleanFileName = (raw = 'file') => {
    let name = String(raw)
    if ([...name].every((c) => c.charCodeAt(0) <= 0xff)) {
        const decoded = Buffer.from(name, 'latin1').toString('utf8')
        if (!decoded.includes('\uFFFD')) name = decoded
    }
    name = name.split(/[\\/]/).pop().replace(/[\u0000-\u001f\u007f"<>|:*?]/g, '').trim() || 'file'
    return name.length > 120 ? name.slice(-120) : name
}
