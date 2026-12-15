const WEIGHTS = { skills: 40, interests: 25, availability: 20, experience: 10, workMode: 5 }
const EXPERIENCE_RANK = { NONE: 0, BEGINNER: 1, INTERMEDIATE: 2, EXPERIENCED: 3 }
import { aliasCategories } from '../../shared/categories.js'
const overlapRatio = (a=[], b=[]) => { if (!b.length) return 1; if (!a.length) return 0; const s = new Set(a); return b.filter((i)=>s.has(i)).length/b.length }
// Work mode fit. ANY and HYBRID both mean "fine with remote or onsite" (a hybrid worker does some of each), so they fit every listing.
// A hybrid listing needs both, so someone who wants only remote or only onsite gets half credit. Everything else must match.
export const workModeFit = (pref = 'ANY', listingMode) => {
    if (pref === 'ANY' || pref === 'HYBRID' || pref === listingMode) return 1
    if (listingMode === 'HYBRID') return 0.5
    return 0
}
// Skills are typed by hand on both sides, so compare them forgivingly: ignore case, punctuation and plural endings, and let a
// shorter skill match a longer one that contains it as whole words ("excel" and "ms excel", "social media" and "social media marketing").
const stem = (w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w)
export const skillWords = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean).map(stem)
export const skillsMatch = (a, b) => {
    const x = skillWords(a), y = skillWords(b)
    if (!x.length || !y.length) return false
    const [small, big] = x.length <= y.length ? [x, y] : [y, x]
    return small.every((w) => big.includes(w))
}
/** Share of the listing's required skills that the person has, using skillsMatch. */
export const skillOverlap = (mine = [], required = []) => { if (!required.length) return 1; if (!mine.length) return 0; return required.filter((r) => mine.some((m) => skillsMatch(m, r))).length / required.length }
export const computeMatchScore = (profile, listing) => {
    const skillRatio = skillOverlap(profile.skills, listing.requiredSkills)
    const interestRatio = overlapRatio(aliasCategories(profile.interests), aliasCategories(listing.category))
    const reqHrs = listing.estimatedWeeklyHours||0
    const hoursOk = (profile.weeklyAvailabilityHours||0) >= reqHrs
    const daysRatio = overlapRatio(profile.availableDays, listing.requiredDays)
    const availRatio = (hoursOk?0.6:Math.min(0.6,((profile.weeklyAvailabilityHours||0)/Math.max(reqHrs,1))*0.6)) + daysRatio*0.4
    const userExp = EXPERIENCE_RANK[profile.experienceLevel??'NONE']
    const reqExp = EXPERIENCE_RANK[listing.experienceLevelRequired??'NONE']
    const expRatio = userExp >= reqExp ? 1 : Math.max(0, 1-(reqExp-userExp)*0.4)
    const pref = profile.preferredWorkMode||'ANY'
    const modeRatio = workModeFit(pref, listing.workMode)
    const skills = { weight: WEIGHTS.skills, points: Math.round(skillRatio*WEIGHTS.skills), ratio: skillRatio, detail: skillRatio===1?'All required skills matched':skillRatio>0?`Partial skill match (${Math.round(skillRatio*100)}%)`:'No required skills matched' }
    const interests = { weight: WEIGHTS.interests, points: Math.round(interestRatio*WEIGHTS.interests), ratio: interestRatio, detail: interestRatio===1?'Interests fully aligned':interestRatio>0?'Partial interest alignment':'Outside your stated interests' }
    const availability = { weight: WEIGHTS.availability, points: Math.round(availRatio*WEIGHTS.availability), ratio: availRatio, detail: hoursOk&&daysRatio>=1?'Availability fully covers this opportunity':!hoursOk?`Needs ${reqHrs}hrs/week; you have ${profile.weeklyAvailabilityHours||0}`:'Partial availability overlap' }
    const experience = { weight: WEIGHTS.experience, points: Math.round(expRatio*WEIGHTS.experience), ratio: expRatio, detail: userExp>=reqExp?'Experience meets requirement':`Listing prefers ${listing.experienceLevelRequired||'NONE'}` }
    const workMode = { weight: WEIGHTS.workMode, points: Math.round(modeRatio*WEIGHTS.workMode), ratio: modeRatio, detail: modeRatio===1?'Work mode matches your preference':modeRatio>0?`This listing is hybrid (remote and onsite); you prefer ${pref}`:`You prefer ${pref}, listing is ${listing.workMode}` }
    const score = skills.points+interests.points+availability.points+experience.points+workMode.points
    return { score: Math.max(0,Math.min(100,score)), breakdown: { skills, interests, availability, experience, workMode } }
}
export const rankSideHustles = (profile, listings, minScore=0) => listings.map((l)=>{ const {score,breakdown}=computeMatchScore(profile,l); return {listing:l,score,breakdown} }).filter((e)=>e.score>=minScore).sort((a,b)=>b.score-a.score)
