// Sets the demo employer's password to Employer12345! (or SEED_EMPLOYER_PASSWORD) and makes sure the account is verified and active.
// Use through: npm run reset:employer:test   (test database)
import '../src/configs/load-env.js'
import mongoose from 'mongoose'
import bcrypt from 'bcrypt'
import User from '../src/modules/auth/models/user.model.js'
const email = process.env.SEED_EMPLOYER_EMAIL || 'employer@microlaunch.local'
const pw = process.env.SEED_EMPLOYER_PASSWORD || 'Employer12345!'
await mongoose.connect(process.env.DATABASE_URL)
const r = await User.updateOne({ email }, { $set: { password: await bcrypt.hash(pw, await bcrypt.genSalt(10)), isEmailVerified: true, isActive: true } })
console.log(r.matchedCount ? `Done. Log in as ${email} with password: ${pw}` : `No account with ${email} found in "${mongoose.connection.name}". Run npm run seed:test first.`)
await mongoose.disconnect()
