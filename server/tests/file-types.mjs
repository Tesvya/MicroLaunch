// Unit tests for the upload rules: files are recognised by their CONTENT, per purpose. Sample files are built in memory.
import { detectFileType, SCOPES } from '../src/modules/applications/fileTypes.js'
const B = (...p) => Buffer.concat(p.map((x) => (Buffer.isBuffer(x) ? x : Buffer.from(x, 'latin1'))))
const zip = (...names) => B(Buffer.from([0x50, 0x4b, 0x03, 0x04]), '\0'.repeat(26), ...names, '\0'.repeat(40))
const ole = B(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]), '\0'.repeat(600))
const S = {
  pdf: B('%PDF-1.4\n', '\0'.repeat(30)), png: B(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), '\0'.repeat(30)), jpg: B(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), '\0'.repeat(30)),
  gif: B('GIF89a', '\0'.repeat(30)), webp: B('RIFF', '\x1e\0\0\0', 'WEBPVP8 ', '\0'.repeat(30)),
  docx: zip('word/document.xml'), xlsx: zip('xl/workbook.xml'), pptx: zip('ppt/presentation.xml'),
  odt: zip('mimetype', 'application/vnd.oasis.opendocument.text'), ods: zip('mimetype', 'application/vnd.oasis.opendocument.spreadsheet'),
  txt: Buffer.from('Weekly log\n- wrote 10 captions\n- ñandú café ✓\n'), csv: Buffer.from('date,task,hours\n2026-12-01,captions,3\n'),
  plainZip: zip('hello.txt'), evilDocx: zip('a.exe'), svg: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
  html: Buffer.from('<html><script>alert(1)</script></html>'), exe: B('MZ', '\0'.repeat(100)), binTxt: B('MZ\x90\0\x03\0binary\0\x01'), badCsv: Buffer.from([0xff, 0xfe, 0x00, 0x01, 0x80, 0x81])
}
let pass = 0, fail = 0
const check = (name, ok) => { ok ? pass++ : (fail++, console.log('  FAIL', name)) }
const kind = (buf, name, scope) => detectFileType(buf, name, scope)?.kind || null
for (const [buf, name, k] of [[S.pdf, 'a.pdf', 'pdf'], [S.png, 'a.png', 'png'], [S.jpg, 'a.jpg', 'jpg'], [S.gif, 'a.gif', 'gif'], [S.webp, 'a.webp', 'webp'], [S.docx, 'a.docx', 'docx'], [S.xlsx, 'a.xlsx', 'xlsx'], [S.pptx, 'a.pptx', 'pptx'], [S.odt, 'a.odt', 'odt'], [S.ods, 'a.ods', 'ods'], [S.txt, 'a.txt', 'txt'], [S.csv, 'a.csv', 'csv'], [ole, 'a.doc', 'doc'], [ole, 'a.xls', 'xls'], [ole, 'a.ppt', 'ppt']]) check(`work accepts ${name}`, kind(buf, name, 'WORK') === k)
for (const [buf, name] of [[S.plainZip, 'a.zip'], [S.plainZip, 'a.docx'], [S.evilDocx, 'a.docx'], [S.svg, 'a.svg'], [S.html, 'a.html'], [S.exe, 'a.exe'], [S.exe, 'a.txt'], [S.binTxt, 'a.txt'], [S.badCsv, 'a.csv'], [ole, 'a.dat'], [S.txt, 'a.png'], [Buffer.alloc(0), 'a.txt']]) check(`work refuses ${name} (${buf.length} bytes)`, kind(buf, name, 'WORK') === null)
check('a PDF renamed .txt is still recognised as a PDF', kind(S.pdf, 'x.txt', 'WORK') === 'pdf')
for (const [buf, name] of [[S.xlsx, 'a.xlsx'], [S.pptx, 'a.pptx'], [S.txt, 'a.txt'], [S.csv, 'a.csv'], [S.gif, 'a.gif'], [S.odt, 'a.odt']]) { check(`business refuses ${name}`, kind(buf, name, 'BUSINESS') === null); check(`ID refuses ${name}`, kind(buf, name, 'ID') === null) }
for (const [buf, name] of [[S.pdf, 'a.pdf'], [S.png, 'a.png'], [S.docx, 'a.docx'], [ole, 'a.doc']]) { check(`business accepts ${name}`, !!kind(buf, name, 'BUSINESS')); check(`ID accepts ${name}`, !!kind(buf, name, 'ID')) }
check('business accepts webp', kind(S.webp, 'a.webp', 'BUSINESS') === 'webp'); check('ID refuses webp (OCR cannot read it)', kind(S.webp, 'a.webp', 'ID') === null)
check('all scopes defined', ['ID', 'BUSINESS', 'WORK'].every((s) => SCOPES[s].length))
console.log(`file-types: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0)
