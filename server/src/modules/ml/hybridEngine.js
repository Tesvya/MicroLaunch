import { computeMatchScore } from '../recommendations/matchEngine.js'
import { extractFeatures } from './featureEngineering.js'
import { getModel } from './modelLoader.js'
const RF_W=0.40,RULE_W=0.60
// A job is only hidden for hours when it needs far more time than the person has (under a quarter). Otherwise the availability score already lowers it,
// and a person who has not set their hours (0) is never filtered out on hours.
export const MIN_HOURS_SHARE=0.25
// Skills decide whether a job is recommended at all: the blended score is scaled by how many of the required skills the user has.
// All skills -> x1.00, none -> x0.40, so a job with no skill match can no longer look like a good match on interests, hours and work mode alone.
export const SKILL_FLOOR=0.4
export const skillMultiplier=(ratio)=>SKILL_FLOOR+(1-SKILL_FLOOR)*Math.max(0,Math.min(1,ratio))
export const computeHybridScore=(profile,listing)=>{const{score:rs,breakdown}=computeMatchScore(profile,listing);const model=getModel();let rfc=null,hs=rs;if(model){try{const votes=model.predictionValues([extractFeatures(profile,listing)]).getRow(0);rfc=votes.filter((v)=>v===1).length/votes.length;hs=Math.max(0,Math.min(100,Math.round(rs*RULE_W+rfc*100*RF_W)))}catch(e){console.error('[ML]',e.message)}}const mult=skillMultiplier(breakdown.skills.ratio);const blended=hs;hs=Math.max(0,Math.min(100,Math.round(blended*mult)));return{score:hs,breakdown:{...breakdown,skillGate:{multiplier:Math.round(mult*100)/100,scoreBeforeGate:blended,detail:mult>=1?'All required skills matched: no reduction':breakdown.skills.ratio>0?`Missing some required skills: score scaled to ${Math.round(mult*100)}%`:'None of the required skills matched: score scaled to 40%'},mlComponent:rfc!==null?{rfConfidence:Math.round(rfc*100),detail:rfc>=0.7?'Random Forest predicts high engagement likelihood':rfc>=0.4?'Random Forest predicts moderate engagement likelihood':'Random Forest predicts lower engagement likelihood',weight:Math.round(RF_W*100),points:Math.round(rfc*100*RF_W)}:{rfConfidence:null,detail:'ML model not yet trained. Run `npm run ml:train`.',weight:0,points:0}}}}
export const rankSideHustlesHybrid=(profile,listings,minScore=0)=>{const filtered=listings.filter((l)=>{const req=l.estimatedWeeklyHours||0;const hrs=profile.weeklyAvailabilityHours||0;return req===0||hrs===0||hrs>=req*MIN_HOURS_SHARE});return filtered.map((l)=>{const{score,breakdown}=computeHybridScore(profile,l);return{listing:l,score,breakdown}}).filter((e)=>e.score>=minScore).sort((a,b)=>b.score-a.score)}
