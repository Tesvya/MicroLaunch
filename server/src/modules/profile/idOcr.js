import path from 'path'
import os from 'os'
import { createRequire as cr } from 'module'
// Automatic ID check. Reads a photo of an ID with OCR (Tesseract, running on our own server: the ID never leaves the system),
// then looks for words that belong on that kind of ID and for the account holder's name.
// It is a FIRST-PASS filter: a match approves automatically, anything unclear goes to an administrator.

const require = cr(import.meta.url)
const OCR_TIMEOUT_MS = Number(process.env.OCR_TIMEOUT_MS || 40000)

// Each document type: words that must appear (any one of `must`) plus supporting words that raise confidence.
export const DOCUMENT_TERMS = {
    PWD_ID: { must: ['person with disability', 'persons with disability', 'persons with disabilities', 'pwd', 'pdao', 'disability'], support: ['republic of the philippines', 'city', 'municipality', 'social welfare', 'id no', 'valid'] },
    SENIOR_ID: { must: ['senior citizen', 'senior citizens', 'osca', 'office of the senior'], support: ['republic of the philippines', 'city', 'municipality', 'id no', 'birth', 'valid'] },
    SCHOOL_ID: { must: ['student', 'university', 'college', 'school', 'institute', 'academy'], support: ['id no', 'id number', 'valid', 'course', 'program', 'expires', 'school year', 'sy'] }
}
export const DOCUMENT_TYPES = [...Object.keys(DOCUMENT_TERMS), 'OTHER']

let workerPromise = null
const getWorker = async () => {
    if (!workerPromise) {
        workerPromise = (async () => {
            const { createWorker } = require('tesseract.js')
            const langPath = path.dirname(require.resolve('@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz'))
            // errorHandler: a bad image makes the worker thread throw; without a handler that would crash the whole server
            return createWorker('eng', 1, { langPath, gzip: true, cachePath: path.join(os.tmpdir(), 'microlaunch-ocr'), errorHandler: (e) => console.error('[OCR worker]', e?.message || e) })
        })().catch((e) => { workerPromise = null; throw e })
    }
    return workerPromise
}
// Cheap structural check so a corrupt file never reaches the OCR engine (PNG needs a valid IHDR; JPEG needs start and end markers)
export const looksDecodable = (buf) => {
    if (!buf || buf.length < 32) return false
    if (buf[0] === 0x89 && buf[1] === 0x50) {
        if (buf.toString('latin1', 12, 16) !== 'IHDR') return false
        const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20)
        return w > 0 && h > 0 && w <= 12000 && h <= 12000 && buf.includes(Buffer.from('IDAT')) && buf.includes(Buffer.from('IEND'))
    }
    if (buf[0] === 0xff && buf[1] === 0xd8) return buf[buf.length - 2] === 0xff && buf[buf.length - 1] === 0xd9
    return false
}
// One page at a time keeps memory low on small hosts
let queue = Promise.resolve()
export const readText = (buffer) => {
    const job = queue.then(async () => {
        const worker = await getWorker()
        const result = await Promise.race([worker.recognize(buffer), new Promise((_, rej) => setTimeout(() => rej(new Error('OCR timed out')), OCR_TIMEOUT_MS))])
        return String(result?.data?.text || '')
    })
    queue = job.catch(() => {})
    return job
}

const normalize = (t) => String(t).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim()
const distance = (a, b) => { // Levenshtein, enough to forgive an OCR slip such as "rn" for "m"
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
    for (let j = 1; j <= b.length; j++) d[0][j] = j
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    return d[a.length][b.length]
}
export const nameFound = (text, fullName) => {
    const words = normalize(text).split(' ').filter(Boolean)
    const tokens = normalize(fullName).split(' ').filter((t) => t.length >= 3)
    if (!tokens.length) return false
    const hit = tokens.filter((t) => words.some((w) => w === t || (t.length >= 5 && w.length >= 4 && distance(w, t) <= 1)))
    return hit.length >= Math.min(2, tokens.length) // first AND last name when the account has both
}

// The disability categories printed on Philippine PWD forms and IDs, mapped to the types this system uses (shared/accessibility.js).
// Only full phrases or very specific words count, so ordinary ID wording such as "Persons with Disability" never matches by itself.
const CATEGORY_PATTERNS = [
    ['VISUAL', /visual disabilit|visual impairment|visually impaired|\bblind(ness)?\b|\blow vision\b/],
    ['HEARING', /\bdeaf\b|hard of hearing|hearing disabilit|hearing impairment|hearing loss/],
    ['SPEECH', /speech and language|speech disabilit|speech impairment/],
    ['INTELLECTUAL', /\bintellectual\b/],
    ['LEARNING', /learning disabilit/],
    ['PSYCHOSOCIAL', /psycho ?social|mental disabilit/],
    ['CHRONIC_ILLNESS', /\bcancer\b|rare disease|chronic illness/]
]
// "Physical" or "orthopedic" does not say whether legs or arms are affected, which is what the matching needs, so the person is asked.
const PHYSICAL_PATTERN = /orthop[a-z]*dic|physical disabilit|physical impairment|locomotor/
/** Reads the disability category (or categories) printed on a PWD ID. Pure function. */
export const detectDisabilityTypes = (text) => {
    const norm = normalize(text)
    return { types: CATEGORY_PATTERNS.filter(([, re]) => re.test(norm)).map(([type]) => type), physical: PHYSICAL_PATTERN.test(norm) }
}

/** Decides what the OCR text means for the chosen document type. Pure function, easy to test. */
export const assess = ({ text, documentType, fullName }) => {
    const norm = normalize(text)
    const terms = DOCUMENT_TERMS[documentType]
    const matchedTerms = terms ? [...terms.must, ...terms.support].filter((w) => norm.includes(w)) : []
    const typeMatched = Boolean(terms) && terms.must.some((w) => norm.includes(w))
    const nameMatched = nameFound(text, fullName)
    const supportCount = terms ? terms.support.filter((w) => norm.includes(w)).length : 0
    const confidence = Math.round(((typeMatched ? 0.45 : 0) + (nameMatched ? 0.4 : 0) + Math.min(supportCount, 3) * 0.05) * 100) / 100
    const found = documentType === 'PWD_ID' ? detectDisabilityTypes(text) : { types: [], physical: false }
    return { typeMatched, nameMatched, matchedTerms: [...new Set(matchedTerms)], confidence, autoApprove: typeMatched && nameMatched && norm.length > 20, detectedTypes: found.types, physicalDetected: found.physical }
}

/**
 * Runs the check over the uploaded images. Never throws: any problem simply means "send it to an administrator".
 * Only PNG/JPG photos can be read; PDFs and Word files always go to manual review.
 */
export const verifyDocuments = async ({ files, documentType, fullName }) => {
    if (documentType === 'OTHER') return { ran: false, autoApprove: false, note: 'This kind of document is always checked by an administrator.' }
    const images = files.filter((f) => /^image\/(png|jpeg)$/.test(f.mimeType) && looksDecodable(f.data))
    if (!images.length) return { ran: false, autoApprove: false, note: 'Only readable photos (PNG/JPG) can be checked automatically. An administrator will check this file.' }
    try {
        let best = null
        const seen = new Set(); let physical = false // the category may be on either side of the card, so combine every photo
        for (const f of images) {
            const text = await readText(f.data)
            const a = { ...assess({ text, documentType, fullName }), textSample: normalize(text).slice(0, 240) }
            a.detectedTypes.forEach((t) => seen.add(t)); physical = physical || a.physicalDetected
            if (!best || a.confidence > best.confidence) best = a
        }
        best = { ...best, detectedTypes: [...seen], physicalDetected: physical }
        return { ran: true, ...best, note: best.autoApprove ? 'The ID type and the account holder\'s name were both found on the document.' : `${best.typeMatched ? '' : 'The document does not look like the selected ID type. '}${best.nameMatched ? '' : 'The account name was not found on the document. '}An administrator will check it.`.trim() }
    } catch (error) {
        console.error('[OCR]', error.message)
        return { ran: false, autoApprove: false, note: 'The automatic check could not read this file. An administrator will check it.' }
    }
}
