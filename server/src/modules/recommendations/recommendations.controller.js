import SideHustle from '../sidehustles/models/side-hustle.model.js'
import UserProfile from '../profile/models/user-profile.model.js'
import PwdVerification from '../profile/models/pwd-verification.model.js'
import RecommendationLog from './models/recommendation-log.model.js'
import { rankSideHustlesHybrid } from '../ml/hybridEngine.js'
import { getMetrics } from '../ml/modelLoader.js'
import { withFilledCounts } from '../applications/filledCounts.js'
import { verifiedTypes } from '../profile/disability.js'
import { conflictsFor } from '../../shared/accessibility.js'
// Weak matches are not recommended (they stay visible under Browse)
const MIN_RECOMMENDED_SCORE = 20
export const getMyRecommendations = async (req, res) => {
    try {
        const profile = await UserProfile.findOne({ userId: req.user._id }).lean()
        if (!profile) return res.status(400).json({ message: 'Complete your profile first to get recommendations' })
        // An unverified PWD claim must not influence matching
        {
            const NEEDS = { PWD: 'PWD_ID', SENIOR_CITIZEN: 'SENIOR_ID', STUDENT: 'SCHOOL_ID' } // each protected group needs the matching approved ID
            if (NEEDS[profile.userGroup] && !(await PwdVerification.exists({ userId: req.user._id, status: 'APPROVED', documentType: NEEDS[profile.userGroup] }))) profile.userGroup = 'OTHER'
        }
        // Work the person's verified disability makes impossible is left out of their matches (Browse can still show it)
        const types = await verifiedTypes(req.user._id)
        const all = await SideHustle.find({ status: 'ACTIVE' }).lean()
        const listings = await withFilledCounts(types.length && req.query.includeAll !== 'true' ? all.filter((l) => !conflictsFor(types, l.workDemands).length) : all)
        const ranked = rankSideHustlesHybrid(profile, listings, Number.isFinite(Number(req.query.minScore)) && req.query.minScore !== undefined ? Number(req.query.minScore) : MIN_RECOMMENDED_SCORE)
        // A job is only recommended when at least one required skill matches (a lower score cutoff must not let unrelated jobs in)
        const matched = req.query.includeAll === 'true' || req.query.minScore !== undefined ? ranked : ranked.filter((e) => (e.breakdown?.skills?.ratio ?? 0) > 0)
        const top = matched.slice(0, Number(req.query.limit)||20)
        if (top.length) RecommendationLog.insertMany(top.map((e)=>({ userId: req.user._id, sideHustleId: e.listing._id, score: e.score, breakdown: e.breakdown }))).catch(()=>{})
        const ml = getMetrics()
        return res.status(200).json({ properties: { recommendations: top.map((e)=>({ sideHustle: e.listing, score: e.score, breakdown: e.breakdown })), engineInfo: { mode: ml?'hybrid':'rule-based', mlModelTrained: !!ml, testAccuracy: ml?.testMetrics?.accuracy??null } } })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}
export const respondToRecommendation = async (req, res) => {
    try {
        const { response } = req.body
        if (!['SAVED','STARTED','DISMISSED'].includes(response)) return res.status(400).json({ message: 'Invalid response' })
        await RecommendationLog.findOneAndUpdate({ userId: req.user._id, sideHustleId: req.params.sideHustleId }, { $set: { userResponse: response } }, { sort: { createdAt: -1 } })
        return res.status(200).json({ message: 'Response recorded' })
    } catch (error) { return res.status(500).json({ message: error.message }) }
}
