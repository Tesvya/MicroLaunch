// Unit tests for the scoring rules (no database or server needed). Run: node tests/match-engine.mjs
import { computeMatchScore, workModeFit } from '../src/modules/recommendations/matchEngine.js'
import { skillMultiplier } from '../src/modules/ml/hybridEngine.js'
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
console.log(`\n=== Match engine: ${pass} passed, ${fail} failed ===`)
process.exit(fail ? 1 : 0)
