import PwdVerification from './models/pwd-verification.model.js'
// A person's disability types count only while their PWD ID is approved.
export const verifiedTypes = async (userId) => {
  const v = await PwdVerification.findOne({ userId, status: 'APPROVED', documentType: 'PWD_ID' }).select('disabilityTypes').lean()
  return v?.disabilityTypes || []
}
