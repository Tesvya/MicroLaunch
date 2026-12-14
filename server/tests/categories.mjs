// The category list must be the same on the server and in the web app, and the listing/profile rules must use it.
import fs from 'fs'
import { CATEGORIES, normalizeCategories } from '../src/shared/categories.js'
import { createSideHustleSchema, updateSideHustleSchema } from '../src/modules/sidehustles/sidehustles.validator.js'
import { upsertProfileSchema } from '../src/modules/profile/profile.validator.js'
let pass = 0, fail = 0
const check = (n, ok) => { ok ? pass++ : (fail++, console.log('  FAIL', n)) }
const web = fs.readFileSync(new URL('../../web/src/shared/categories.js', import.meta.url), 'utf8')
const webValues = [...web.matchAll(/value:\s*'([^']+)'/g)].map((m) => m[1])
check('web and server category lists are identical', JSON.stringify(webValues) === JSON.stringify(CATEGORIES))
const base = { title: 't', description: 'd', openings: 1 }
const parse = (category) => createSideHustleSchema.safeParse({ body: { ...base, category } })
check('a listed category is accepted', parse(['writing']).success)
check('case and spaces are forgiven', parse([' Admin Support ']).success && parse([' Admin Support ']).data.body.category[0] === 'admin support')
check('an unknown category is refused', !parse(['qa']).success)
check('no category is refused', !parse([]).success && !createSideHustleSchema.safeParse({ body: base }).success)
check('updates may leave the category out', updateSideHustleSchema.safeParse({ body: { title: 'x' } }).success)
check('updates still refuse an unknown category', !updateSideHustleSchema.safeParse({ body: { category: ['qa'] } }).success)
const prof = upsertProfileSchema.safeParse({ body: { interests: ['Writing', 'basket weaving', 'writing', 'design'] } })
check('profile interests keep only listed categories, once each', prof.success && JSON.stringify(prof.data.body.interests) === JSON.stringify(['writing', 'design']))
check('normalizeCategories handles junk', normalizeCategories(null).length === 0 && normalizeCategories(['x']).length === 0)
console.log(`categories: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0)
