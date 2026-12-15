import fs from 'fs'
import { weeklyHours } from '../src/shared/hours.js'
import { isValidSubcategory } from '../src/shared/categories.js'
import * as web from '../../web/src/shared/categories.js'
let pass = 0, fail = 0
const check = (n, ok) => { ok ? pass++ : fail++; console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${n}`) }
check('per week stays as entered', weeklyHours(10, 'WEEK', 3) === 10)
check('per day multiplies by the days chosen', weeklyHours(2, 'DAY', 3) === 6)
check('per day with no days counts 5', weeklyHours(2, 'DAY', 0) === 10 && weeklyHours(2, 'DAY') === 10)
check('half hours round to one decimal', weeklyHours(1.5, 'DAY', 3) === 4.5)
check('negative, empty and junk values are 0', weeklyHours(-4, 'WEEK') === 0 && weeklyHours('', 'DAY', 2) === 0 && weeklyHours('abc', 'WEEK') === 0)
check('never above 168 hours a week', weeklyHours(24, 'DAY', 7) === 168 && weeklyHours(24, 'DAY', 9) === 168)
check('the web copy is identical', fs.readFileSync(new URL('../src/shared/hours.js', import.meta.url), 'utf8') === fs.readFileSync(new URL('../../web/src/shared/hours.js', import.meta.url), 'utf8'))
check('every category accepts "Other" as a subcategory', web.CATEGORIES.every((c) => isValidSubcategory(c.value, 'other') && web.subcategoriesOf(c.value).some((s) => s.value === 'other')))
check('Other is shown last and labelled', web.subcategoriesOf('writing').at(-1).label === 'Other' && web.subcategoryLabel('writing', 'other') === 'Other' && web.subcategoryLabel('writing', 'other', 'Calligraphy') === 'Other: Calligraphy')
check('an unknown category has no subcategories, not even Other', web.subcategoriesOf('nonsense').length === 0 && !isValidSubcategory('nonsense', 'other'))
console.log(`\n=== Hours and Other: ${pass} passed, ${fail} failed ===`); process.exit(fail ? 1 : 0)
