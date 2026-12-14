// Builds the bundled Philippine place list used by address suggestions.
// Source: the PSGC (Philippine Standard Geographic Code) data from the MIT-licensed "psgc" npm package.
// Usage:  node scripts/build-places.mjs [path-to-psgc-data-folder]
// Default folder: node_modules/psgc/dist/data. Output: src/modules/places/data/ph-places.json.gz (committed).
import fs from 'fs'
import path from 'path'
import zlib from 'zlib'
import { fileURLToPath } from 'url'

const here = path.dirname(fileURLToPath(import.meta.url))
const dir = process.argv[2] || path.resolve(here, '../node_modules/psgc/dist/data')
const read = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
const municipalities = read('municipalities.json'), barangays = read('barangays.json'), provinces = read('provinces.json')

const provinceOf = new Map(provinces.map((p) => [p.name, p]))
// A city/municipality name that exists in more than one province is ambiguous for barangays, so those barangays are skipped
// (the city itself is still listed with its province).
const byName = new Map()
for (const m of municipalities) { if (!byName.has(m.name)) byName.set(m.name, []); byName.get(m.name).push(m) }

const tidy = (t) => String(t).replace(/\b(Del|De|Of|Ng|Sa|Y)\b/g, (m) => m.toLowerCase()).replace(/^de /, 'De ')
const cityLabel = (m) => (m.city && !/city$/i.test(m.name) ? `${m.name} City` : m.name)
const out = { v: 1, source: 'PSGC via npm psgc (MIT)', cities: [], barangays: [] }
for (const m of municipalities) out.cities.push([cityLabel(m), tidy(m.province), m.city ? 1 : 0])
let skipped = 0
for (const b of barangays) {
  const options = byName.get(b.citymun)
  if (!options || options.length !== 1) { skipped++; continue }
  const m = options[0]
  out.barangays.push([b.name.replace(/\s*\(Pob\.\)\s*/i, ' (Poblacion)').trim(), cityLabel(m), tidy(m.province)])
}
const target = path.resolve(here, '../src/modules/places/data/ph-places.json.gz')
fs.mkdirSync(path.dirname(target), { recursive: true })
fs.writeFileSync(target, zlib.gzipSync(JSON.stringify(out), { level: 9 }))
console.log(`cities/municipalities: ${out.cities.length}, barangays: ${out.barangays.length} (skipped ${skipped} ambiguous), file: ${(fs.statSync(target).size / 1024).toFixed(0)} KB`)
