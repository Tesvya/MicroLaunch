import EmployerProfile from './models/employer-profile.model.js'
/** Route guard (use after guard(['EMPLOYER'])): only employers whose business an admin has verified may continue. */
export const requireVerifiedEmployer = async (req, res, next) => {
    try {
        const p = await EmployerProfile.findOne({ userId: req.user._id }).select('verificationStatus')
        if (p?.verificationStatus !== 'APPROVED') return res.status(403).json({ code: 'EMPLOYER_NOT_VERIFIED', message: 'Your employer account must be verified by an administrator before you can do this. Submit your business details under My Business.' })
        req.employerProfile = p; next()
    } catch (error) { res.status(500).json({ message: error.message }) }
}
