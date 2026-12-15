import '../configs/load-env.js'
import { dbConnection } from '../configs/db.config.js'
import mongoose from 'mongoose'
import crypto from 'crypto'
import bcrypt from 'bcrypt'
import Role from '../modules/auth/models/role.model.js'
import User from '../modules/auth/models/user.model.js'
import EmployerProfile from '../modules/employers/models/employer-profile.model.js'
import SideHustle from '../modules/sidehustles/models/side-hustle.model.js'
const EMAIL=process.env.SEED_ADMIN_EMAIL||'admin@microlaunch.local'
import { LISTINGS } from './sample-listings.js'
const EMPLOYER_EMAIL=process.env.SEED_EMPLOYER_EMAIL||'employer@microlaunch.local'
const isRemoteDb=!/(127\.0\.0\.1|localhost)/.test(process.env.DATABASE_URL||'')
// A demo employer owns the sample listings. On a real database the password must be provided (or a random one is generated and printed once).
const employerPassword=()=>process.env.SEED_EMPLOYER_PASSWORD||(isRemoteDb?crypto.randomBytes(9).toString('base64url'):'Employer12345!')
const run=async()=>{
    await dbConnection()
    for(const r of [{name:'EMPLOYER',description:'Verified employer who posts side-hustles, reviews applicants and pays workers.'}])await Role.findOneAndUpdate({name:r.name},{$setOnInsert:r},{upsert:true,new:true})
    const role=await Role.findOne({name:'EMPLOYER'})
    let employer=await User.findOne({email:EMPLOYER_EMAIL})
    if(!employer){const pw=employerPassword();employer=await User.create({name:'Demo Employer',email:EMPLOYER_EMAIL,password:await bcrypt.hash(pw,await bcrypt.genSalt(10)),roleId:role._id,hasCompletedProfile:true,isEmailVerified:true});console.log(`Demo employer created:\n  email: ${EMPLOYER_EMAIL}\n  password: ${pw}`)}
    if(!await EmployerProfile.exists({userId:employer._id}))await EmployerProfile.create({userId:employer._id,businessName:'MICROLAUNCH Demo Employer',businessType:'Sample business',description:'Demo account that owns the sample listings.',verificationStatus:'APPROVED',decidedAt:new Date()})
    let c=0
    let u=0
    for(const l of LISTINGS){const found=await SideHustle.findOne({title:l.title}).select('_id subcategory');if(!found){await SideHustle.create({...l,employerId:employer._id});c++}else if(l.workDemands&&!(await SideHustle.exists({_id:found._id,'workDemands.0':{$exists:true}}))){await SideHustle.updateOne({_id:found._id},{$set:{workDemands:l.workDemands}});u++}else if(!found.subcategory){await SideHustle.updateOne({_id:found._id},{$set:{category:l.category,subcategory:l.subcategory}});u++}} // sample listings made before subcategories existed get one
    console.log(`Seeded ${c} listing(s)${u?`, updated the category of ${u} existing sample listing(s)`:''}.`);await mongoose.disconnect();process.exit(0)
}
run().catch((e)=>{console.error(e);process.exit(1)})
