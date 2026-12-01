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
const LISTINGS=[
    {title:'Freelance Social Media Content Writer',openings:3,description:'Write captions and short posts for small local businesses. Flexible, remote, beginner-friendly.',requiredSkills:['writing','social media','content creation'],category:['writing','marketing'],experienceLevelRequired:'BEGINNER',estimatedWeeklyHours:6,workMode:'REMOTE',requiredDays:[],location:'Remote',payType:'PER_TASK',payAmountMin:500,payAmountMax:2000,suitableFor:['STUDENT','FREELANCER','PWD','PART_TIME_WORKER']},
    {title:'Online English Tutor (Part-Time)',openings:2,description:'Tutor students online in conversational English. Set your own schedule.',requiredSkills:['tutoring','english','communication'],category:['tutoring','education'],experienceLevelRequired:'INTERMEDIATE',estimatedWeeklyHours:10,workMode:'REMOTE',requiredDays:['MON','WED','FRI'],location:'Remote',payType:'HOURLY',payAmountMin:150,payAmountMax:350,suitableFor:['STUDENT','FREELANCER','SENIOR_CITIZEN']},
    {title:'Local Food Delivery Rider',openings:5,description:'Deliver food orders within the city using your own motorcycle or bicycle.',requiredSkills:['driving','navigation','customer service'],category:['delivery','logistics'],experienceLevelRequired:'NONE',estimatedWeeklyHours:15,workMode:'ONSITE',requiredDays:['SAT','SUN'],location:'Cebu City',payType:'PER_TASK',payAmountMin:50,payAmountMax:150,suitableFor:['UNEMPLOYED','PART_TIME_WORKER','STUDENT']},
    {title:'Basic Bookkeeping Assistant (Remote)',openings:1,description:'Help small businesses organize receipts and update spreadsheets weekly.',requiredSkills:['excel','bookkeeping','attention to detail'],category:['finance','admin support'],experienceLevelRequired:'BEGINNER',estimatedWeeklyHours:5,workMode:'REMOTE',requiredDays:[],location:'Remote',payType:'FIXED',payAmountMin:1500,payAmountMax:3000,suitableFor:['PWD','SENIOR_CITIZEN','UNEMPLOYED','FREELANCER']},
    {title:'Graphic Design for Small Shops',openings:2,description:'Design simple posters, menus, and logos for local shops.',requiredSkills:['graphic design','canva','photoshop'],category:['design','marketing'],experienceLevelRequired:'INTERMEDIATE',estimatedWeeklyHours:8,workMode:'HYBRID',requiredDays:[],location:'Cebu City',payType:'PER_TASK',payAmountMin:300,payAmountMax:1500,suitableFor:['STUDENT','FREELANCER','PWD']},
    {title:'Data Entry Clerk (Remote, Flexible)',openings:4,description:'Encode survey responses and customer data into spreadsheets. No experience required.',requiredSkills:['typing','data entry','attention to detail'],category:['admin support'],experienceLevelRequired:'NONE',estimatedWeeklyHours:10,workMode:'REMOTE',requiredDays:[],location:'Remote',payType:'HOURLY',payAmountMin:80,payAmountMax:120,suitableFor:['STUDENT','PWD','SENIOR_CITIZEN','UNEMPLOYED','PART_TIME_WORKER']}
]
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
    for(const l of LISTINGS){if(!await SideHustle.findOne({title:l.title})){await SideHustle.create({...l,employerId:employer._id});c++}}
    console.log(`Seeded ${c} listing(s).`);await mongoose.disconnect();process.exit(0)
}
run().catch((e)=>{console.error(e);process.exit(1)})
