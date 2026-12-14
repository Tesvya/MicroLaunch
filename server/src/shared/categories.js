// The one list of work categories. Listings pick ONE from this list; job seekers tick the ones they like (their "interests").
// The recommender matches them by exact name, so keeping both sides on this list is what makes the interest score reliable.
// (The web copy lives in web/src/shared/categories.js; tests/categories.mjs checks the two stay identical.)
export const CATEGORIES = ['writing', 'marketing', 'tutoring', 'education', 'delivery', 'logistics', 'finance', 'admin support', 'design', 'food', 'crafts', 'technology', 'events']
/** Lower-cases, drops anything not on the list, and removes repeats. */
export const normalizeCategories = (list) => [...new Set((Array.isArray(list) ? list : []).map((s) => String(s).trim().toLowerCase()).filter((c) => CATEGORIES.includes(c)))]
