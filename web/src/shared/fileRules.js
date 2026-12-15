// What people may attach, per purpose. The server checks the real file contents again, so this only gives instant feedback.
export const MAX_FILES = 3
export const MAX_MB = 10
const IMAGES = ['png', 'jpg', 'jpeg', 'webp', 'gif']
const RULES = {
  // Applications and proof of work: documents, spreadsheets, slides, text and pictures (screenshots, photos, designs)
  WORK: { ext: ['pdf', ...IMAGES, 'doc', 'docx', 'odt', 'xls', 'xlsx', 'ods', 'ppt', 'pptx', 'txt', 'csv'], hint: 'PDF, images, Word, Excel, PowerPoint, text or CSV' },
  // Business papers: scans, photos and documents
  BUSINESS: { ext: ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'doc', 'docx'], hint: 'PDF, PNG, JPG, WebP or Word' },
  // ID photos are read automatically, so keep to the formats that already work
  ID: { ext: ['pdf', 'png', 'jpg', 'jpeg', 'doc', 'docx'], hint: 'PDF, PNG, JPG or Word' }
}
export const acceptFor = (scope = 'WORK') => RULES[scope].ext.map((e) => `.${e}`).join(',')
export const hintFor = (scope = 'WORK') => `${RULES[scope].hint} · up to ${MAX_FILES} files · ${MAX_MB} MB each`

/** Adds the picked files to the current ones. Returns the new list and a short message about any file that was left out. */
export const addFiles = (picked, current, scope = 'WORK') => {
  const next = [...current], problems = []
  for (const f of picked) {
    const ext = f.name.includes('.') ? f.name.split('.').pop().toLowerCase() : ''
    if (!RULES[scope].ext.includes(ext)) problems.push(`"${f.name}" is not an accepted file type (${RULES[scope].hint}).`)
    else if (f.size === 0) problems.push(`"${f.name}" is empty.`)
    else if (f.size > MAX_MB * 1048576) problems.push(`"${f.name}" is larger than ${MAX_MB} MB.`)
    else if (next.some((x) => x.name === f.name && x.size === f.size)) continue
    else if (next.length >= MAX_FILES) { problems.push(`You can attach up to ${MAX_FILES} files.`); break }
    else next.push(f)
  }
  return { next, error: problems.join(' ') }
}
