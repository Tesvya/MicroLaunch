// Moves existing data onto the current category list: "tutoring" becomes "education", "logistics" becomes "delivery", repeats are removed.
// Listings or interests that use a name NOT on the list are only reported, never deleted.
// Usage:  npm run migrate:categories            (dry run: shows what would change)
//         npm run migrate:categories -- --apply (makes the changes)
import '../src/configs/load-env.js'
import mongoose from 'mongoose'
import { dbConnection } from '../src/configs/db.config.js'
import SideHustle from '../src/modules/sidehustles/models/side-hustle.model.js'
import UserProfile from '../src/modules/profile/models/user-profile.model.js'
import { CATEGORIES, aliasCategories } from '../src/shared/categories.js'

const apply = process.argv.includes('--apply')
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const run = async () => {
    await dbConnection()
    console.log(`Database: ${mongoose.connection.name} (${apply ? 'APPLYING changes' : 'dry run, nothing is changed'})`)
    const unknownListings = [], unknownInterests = new Map()
    let listingsChanged = 0, profilesChanged = 0

    for (const l of await SideHustle.find({}).select('title category')) {
        const next = aliasCategories(l.category)
        const odd = next.filter((c) => !CATEGORIES.includes(c))
        if (odd.length) unknownListings.push(`"${l.title}" uses ${odd.join(', ')}`)
        if (!same(next, l.category || [])) { listingsChanged++; if (apply) await SideHustle.updateOne({ _id: l._id }, { $set: { category: next } }) }
    }
    for (const p of await UserProfile.find({}).select('interests')) {
        const next = aliasCategories(p.interests)
        for (const c of next.filter((x) => !CATEGORIES.includes(x))) unknownInterests.set(c, (unknownInterests.get(c) || 0) + 1)
        if (!same(next, p.interests || [])) { profilesChanged++; if (apply) await UserProfile.updateOne({ _id: p._id }, { $set: { interests: next } }) }
    }
    console.log(`Listings ${apply ? 'updated' : 'to update'}: ${listingsChanged}`)
    console.log(`Profiles ${apply ? 'updated' : 'to update'}: ${profilesChanged}`)
    if (unknownListings.length) console.log(`\nListings with a category that is not on the list (edit them in My Listings):\n  - ${unknownListings.join('\n  - ')}`)
    if (unknownInterests.size) console.log(`\nInterests that are not on the list (they are ignored by matching and removed the next time a user saves their profile):\n  ${[...unknownInterests].map(([c, n]) => `${c} (${n})`).join(', ')}`)
    if (!apply && (listingsChanged || profilesChanged)) console.log('\nRun again with --apply to make these changes. Back up the database first.')
    await mongoose.disconnect(); process.exit(0)
}
run().catch((e) => { console.error(e); process.exit(1) })
