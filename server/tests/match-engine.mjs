// Unit tests for the scoring rules (no database or server needed). Run: node tests/match-engine.mjs
import { computeMatchScore, workModeFit, skillsMatch, skillOverlap } from '../src/modules/recommendations/matchEngine.js'
import { skillMultiplier, rankSideHustlesHybrid } from '../src/modules/ml/hybridEngine.js'
let pass = 0, fail = 0
const check = (label, ok) => { ok ? pass++ : fail++; console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${label}`) }
const profile = (o = {}) => ({ skills: ['writing', 'excel'], interests: ['writing'], weeklyAvailabilityHours: 10, availableDays: ['MON', 'TUE'], experienceLevel: 'BEGINNER', preferredWorkMode: 'ANY', ...o })
const listing = (o = {}) => ({ requiredSkills: ['writing'], category: ['writing'], estimatedWeeklyHours: 5, requiredDays: ['MON'], experienceLevelRequired: 'BEGINNER', workMode: 'REMOTE', ...o })
const pts = (p, l, k) => computeMatchScore(p, l).breakdown[k].points

check('hybrid worker fits a remote listing fully', workModeFit('HYBRID', 'REMOTE') === 1 && pts(profile({ preferredWorkMode: 'HYBRID' }), listing({ workMode: 'REMOTE' }), 'workMode') === 5)
check('hybrid worker fits an onsite listing fully', workModeFit('HYBRID', 'ONSITE') === 1 && pts(profile({ preferredWorkMode: 'HYBRID' }), listing({ workMode: 'ONSITE' }), 'workMode') === 5)
check('"no preference" fits everything', ['REMOTE', 'ONSITE', 'HYBRID'].every((m) => workModeFit('ANY', m) === 1))
check('remote-only worker vs onsite listing gets 0', pts(profile({ preferredWorkMode: 'REMOTE' }), listing({ workMode: 'ONSITE' }), 'workMode') === 0)
check('remote-only worker vs hybrid listing gets half credit', workModeFit('REMOTE', 'HYBRID') === 0.5 && pts(profile({ preferredWorkMode: 'REMOTE' }), listing({ workMode: 'HYBRID' }), 'workMode') === 3)
check('same mode fits fully', workModeFit('ONSITE', 'ONSITE') === 1)
check('skill gate: all skills keep the score, none keeps 40%', skillMultiplier(1) === 1 && skillMultiplier(0) === 0.4 && Math.abs(skillMultiplier(0.5) - 0.7) < 1e-9)
check('rule score adds up to the five factor points', (() => { const r = computeMatchScore(profile(), listing()); return r.score === Object.values(r.breakdown).reduce((a, b) => a + b.points, 0) })())
// Forgiving skill matching and the hours rule (a listing the person has the skills and interest for must not silently vanish)
check('skills ignore case, punctuation and plurals', skillsMatch('Blog Posts', 'blog post') && skillsMatch('social-media', 'Social Media'))
check('a shorter skill matches a longer one that contains it as whole words', skillsMatch('excel', 'MS Excel') && skillsMatch('social media', 'social media marketing'))
check('unrelated or partial-word skills do not match', !skillsMatch('java', 'javascript') && !skillsMatch('writing', 'driving') && !skillsMatch('', 'excel') && !skillsMatch('cooking', 'baking'))
check('overlap counts matched required skills', skillOverlap(['ms excel'], ['excel', 'typing']) === 0.5 && skillOverlap([], ['excel']) === 0 && skillOverlap(['x'], []) === 1)
{
  const user = profile({ skills: ['MS Excel'], interests: ['writing'], weeklyAvailabilityHours: 0 })
  const job = listing({ requiredSkills: ['excel'], estimatedWeeklyHours: 20 })
  check('a spelling difference no longer zeroes the skill score', pts(user, job, 'skills') === 40)
  check('a person who has not set their hours is not filtered out on hours', rankSideHustlesHybrid(user, [job], 20).length === 1)
  check('a job needing far more than 4x the available hours is still hidden', rankSideHustlesHybrid(profile({ weeklyAvailabilityHours: 4 }), [listing({ estimatedWeeklyHours: 20 })], 0).length === 0)
  check('a job needing up to 4x the available hours is kept', rankSideHustlesHybrid(profile({ weeklyAvailabilityHours: 5 }), [listing({ estimatedWeeklyHours: 20 })], 0).length === 1)
}

console.log(`\n=== Match engine: ${pass} passed, ${fail} failed ===`)
process.exit(fail ? 1 : 0)
