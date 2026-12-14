// Unit checks for address suggestions (no database or server needed). Run: node tests/places.mjs
import http from 'http'
import { suggest, normalize, providerSuggest } from '../src/modules/places/search.js'
let pass = 0, fail = 0
const check = (name, ok, detail = '') => { if (ok) { pass++; console.log(`  PASS  ${name}`) } else { fail++; console.log(`  FAIL  ${name} ${detail}`) } }
const top = (q) => suggest(q).suggestions.map((s) => s.label)

check('normalize strips accents, case and punctuation', normalize('  Peñablanca,  CAGAYAN! ') === 'penablanca cagayan')
check('a city name suggests the city first, with its province', top('pagad')[0] === 'Pagadian City, Zamboanga del Sur', top('pagad')[0])
check('typing "city" is understood', top('Quezon C')[0] === 'Quezon City, Metro Manila', top('Quezon C')[0])
check('province words match too', top('Davao de').every((l) => /Davao del/.test(l)) && top('Davao de').length >= 3)
check('accents and capital letters do not matter', top('PENABLANCA')[0]?.startsWith('Peñablanca') || top('penablanca').length > 0)
check('one letter gives nothing, two letters start suggesting', suggest('p').suggestions.length === 0 && suggest('pa').suggestions.length > 0)
check('empty and comma-only text gives nothing', suggest('').suggestions.length === 0 && suggest('Blk 4,').suggestions.length === 0 && suggest('Blk 4, ').suggestions.length === 0)
const line = '12 Mabini St, San Jos'
const s = suggest(line)
check('a full address line is matched on the last part and says where to replace', s.suggestions[0].label.startsWith('San Jose') && line.slice(0, s.from) === '12 Mabini St, ', `from=${s.from}`)
const s2 = suggest('Blk 4 Lot 2 Rizal Street Pagad')
check('street words before the place are kept', 'Blk 4 Lot 2 Rizal Street Pagad'.slice(0, s2.from) === 'Blk 4 Lot 2 Rizal Street ' && s2.suggestions[0].label.startsWith('Pagadian'), `from=${s2.from}`)
check('"Brgy" prefixes are ignored when searching', top('Brgy. Pagad')[0] === 'Pagadian City, Zamboanga del Sur')
check('barangays are suggested with their city and province', suggest('Dagupan').suggestions.some((x) => x.kind === 'barangay' && /^Brgy\. Dagupan, .+, .+$/.test(x.label)))
check('cities rank above barangays of the same name', suggest('Dagupan').suggestions[0].kind === 'city')
check('at most 8 suggestions, no duplicates', (() => { const r = top('san'); return r.length <= 8 && new Set(r).size === r.length })())
check('nonsense gives an empty list, never an error', suggest('zzzzqq').suggestions.length === 0)
check('very long input is handled', suggest('a'.repeat(5000)).suggestions.length === 0)
check('regex characters are harmless', (() => { try { suggest('(.*+?[^$|\\'); return true } catch { return false } })())
const t = Date.now(); for (let i = 0; i < 50; i++) suggest('san jose' + (i % 3)); check('fast enough for typing (50 searches under 1.5 s)', Date.now() - t < 1500, `${Date.now() - t}ms`)

// Optional street-level provider: Photon-compatible mock
const mock = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x')
  if (u.searchParams.get('q') === 'down') { res.statusCode = 500; return res.end('no') }
  res.setHeader('content-type', 'application/json')
  res.end(JSON.stringify({ features: [{ properties: { name: 'Rizal Avenue', street: 'Rizal Avenue', district: 'Santa Cruz', city: 'Manila', state: 'Metro Manila' } }, { properties: {} }] }))
}).listen(0)
const url = `http://127.0.0.1:${mock.address().port}/api`
check('provider is off unless configured', (await providerSuggest('rizal', { url: '' })).length === 0)
const ex = await providerSuggest('rizal', { url })
check('provider results become labelled street suggestions (empty entries dropped)', ex.length === 1 && ex[0].label === 'Rizal Avenue, Santa Cruz, Manila, Metro Manila' && ex[0].kind === 'street', JSON.stringify(ex))
check('a failing provider never breaks suggestions', (await providerSuggest('down', { url })).length === 0)
check('an unreachable provider never breaks suggestions', (await providerSuggest('x', { url: 'http://127.0.0.1:1/api', timeoutMs: 300 })).length === 0)
mock.close()
console.log(`\n=== Places: ${pass} passed, ${fail} failed ===`)
process.exit(fail ? 1 : 0)
