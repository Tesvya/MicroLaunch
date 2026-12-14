// The category list (with subcategories) must be identical on the server and in the web app, and listing/profile rules must use it.
import { CATEGORY_TREE, CATEGORIES, LEGACY_ALIASES, normalizeCategories, aliasCategories, isValidSubcategory, subcategoriesOf } from '../src/shared/categories.js'
import * as web from '../../web/src/shared/categories.js'
import { createSideHustleSchema, updateSideHustleSchema } from '../src/modules/sidehustles/sidehustles.validator.js'
import { upsertProfileSchema } from '../src/modules/profile/profile.validator.js'
import { computeMatchScore } from '../src/modules/recommendations/matchEngine.js'
import { LISTINGS } from '../src/migrations/sample-listings.js'
let pass = 0, fail = 0
const check = (n, ok) => { ok ? pass++ : (fail++, console.log('  FAIL', n)) }

check('web and server lists are identical (run `npm run sync:categories` if this fails)', JSON.stringify(web.CATEGORY_TREE) === JSON.stringify(CATEGORY_TREE) && JSON.stringify(web.LEGACY_ALIASES) === JSON.stringify(LEGACY_ALIASES))
check('every category has several subcategories, and values are unique', CATEGORY_TREE.every((c) => c.subcategories.length >= 4 && new Set(c.subcategories.map((s) => s.value)).size === c.subcategories.length) && new Set(CATEGORIES).size === CATEGORIES.length)
check('web helpers work', web.subcategoryLabel('writing', 'transcription') === 'Transcription' && web.categoryLabel('tutoring') === 'Education & Tutoring' && web.subcategoriesOf('logistics').length > 0)
check('old names map to current ones', normalizeCategories(['Tutoring', 'logistics']).join() === 'education,delivery' && aliasCategories(['tutoring', 'education', 'qa']).join() === 'education,qa')
check('subcategory checks', isValidSubcategory('writing', 'copywriting') && !isValidSubcategory('writing', 'baking') && isValidSubcategory('tutoring', 'academic tutoring') && subcategoriesOf('nope').length === 0)

const base = { title: 't', description: 'd', openings: 1 }
const parse = (category, extra = {}) => createSideHustleSchema.safeParse({ body: { ...base, category, ...extra } })
check('a listed category is accepted', parse(['writing']).success)
check('case and spaces are forgiven', parse([' Admin Support ']).data?.body.category[0] === 'admin support')
check('an old category name is accepted as its new name', parse(['tutoring']).data?.body.category[0] === 'education')
check('an unknown category is refused', !parse(['qa']).success)
check('no category is refused', !parse([]).success && !createSideHustleSchema.safeParse({ body: base }).success)
check('subcategory is passed through, lower-cased', parse(['writing'], { subcategory: ' Copywriting ' }).data?.body.subcategory === 'copywriting')
check('updates may leave the category out', updateSideHustleSchema.safeParse({ body: { title: 'x' } }).success)
check('updates still refuse an unknown category', !updateSideHustleSchema.safeParse({ body: { category: ['qa'] } }).success)

const prof = upsertProfileSchema.safeParse({ body: { interests: ['Writing', 'basket weaving', 'writing', 'design', 'tutoring'] } })
check('profile interests keep only listed categories (old names mapped), once each', prof.success && prof.data.body.interests.join() === 'writing,design,education')

const p = { skills: ['writing'], interests: ['tutoring'], weeklyAvailabilityHours: 10, availableDays: ['MON'], experienceLevel: 'BEGINNER', preferredWorkMode: 'ANY' }
const l = { requiredSkills: ['writing'], category: ['education'], estimatedWeeklyHours: 5, requiredDays: ['MON'], experienceLevelRequired: 'BEGINNER', workMode: 'REMOTE' }
check('an old interest still matches a new category in scoring', computeMatchScore(p, l).breakdown.interests.points === computeMatchScore({ ...p, interests: ['education'] }, l).breakdown.interests.points && computeMatchScore(p, l).breakdown.interests.ratio === 1)
check('an old listing category still matches a new interest', computeMatchScore({ ...p, interests: ['delivery'] }, { ...l, category: ['logistics'] }).breakdown.interests.ratio === 1)

check('sample listings: valid, unique titles, at least two per category', LISTINGS.every((x) => CATEGORIES.includes(x.category[0]) && isValidSubcategory(x.category[0], x.subcategory)) && new Set(LISTINGS.map((x) => x.title)).size === LISTINGS.length && CATEGORIES.every((c) => LISTINGS.filter((x) => x.category[0] === c).length >= 2))
console.log(`categories: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0)
