// One-time, safe to run again: brings data created before the employer flow in line with the new rules.
//  - old ID verifications were PWD cards: label them PWD_ID
//  - listings that an admin posted are handed to the demo employer so they keep working
import '../configs/load-env.js'
import { dbConnection } from '../configs/db.config.js'
import mongoose from 'mongoose'
import User from '../modules/auth/models/user.model.js'
import SideHustle from '../modules/sidehustles/models/side-hustle.model.js'
import PwdVerification from '../modules/profile/models/pwd-verification.model.js'
const EMPLOYER_EMAIL=process.env.SEED_EMPLOYER_EMAIL||'employer@microlaunch.local'
const run=async()=>{
    await dbConnection()
    const v=await PwdVerification.updateMany({documentType:{$exists:false}},{$set:{documentType:'PWD_ID',autoVerified:false}})
    console.log(`ID verifications labelled PWD_ID: ${v.modifiedCount}`)
    const employer=await User.findOne({email:EMPLOYER_EMAIL})
    if(!employer)console.log('No demo employer yet (run seed:sidehustles first): listings not reassigned.')
    else{const l=await SideHustle.updateMany({employerId:null},{$set:{employerId:employer._id}});console.log(`Listings handed to ${EMPLOYER_EMAIL}: ${l.modifiedCount}`)}
    await mongoose.disconnect();process.exit(0)
}
run().catch((e)=>{console.error(e);process.exit(1)})
