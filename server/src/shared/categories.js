// The one list of work categories and their subcategories.
// A listing picks ONE category (and a subcategory under it); a job seeker ticks the categories they like (their "interests").
// The recommender matches categories by exact name, so both sides must use this list.
// The web copy (web/src/shared/categories.js) is generated from this file by `npm run sync:categories`; tests/categories.mjs checks they match.
const c = (value, label, subs) => ({ value, label, subcategories: subs.map(([v, l]) => ({ value: v, label: l })) })
export const CATEGORY_TREE = [
    c('writing', 'Writing & Content', [['copywriting', 'Copywriting & captions'], ['articles', 'Articles & blog posts'], ['proofreading', 'Proofreading & editing'], ['transcription', 'Transcription'], ['translation', 'Translation']]),
    c('marketing', 'Marketing & Social Media', [['social media management', 'Social media management'], ['campaigns', 'Ads, email & SMS campaigns'], ['market research', 'Market research & surveys'], ['community', 'Community & page moderation']]),
    c('education', 'Education & Tutoring', [['academic tutoring', 'Academic tutoring'], ['language tutoring', 'Language tutoring'], ['arts and music', 'Arts & music lessons'], ['exam review', 'Exam review & coaching'], ['teaching assistant', 'Teaching assistant'], ['child activities', 'Child activities & after-school help']]),
    c('delivery', 'Delivery & Logistics', [['food delivery', 'Food delivery'], ['parcel courier', 'Parcel & courier'], ['errands', 'Errands & personal shopping'], ['packing', 'Packing & sorting'], ['inventory', 'Inventory counting']]),
    c('finance', 'Finance & Bookkeeping', [['bookkeeping', 'Bookkeeping'], ['payroll and invoicing', 'Payroll & invoicing'], ['expense records', 'Receipts & expense records'], ['filing help', 'Tax & document filing help']]),
    c('admin support', 'Admin & Office Support', [['data entry', 'Data entry'], ['virtual assistant', 'Virtual assistant'], ['customer support', 'Customer support (chat, email, phone)'], ['scheduling', 'Scheduling & calendar'], ['document encoding', 'Document encoding & filing']]),
    c('design', 'Design & Creative', [['graphic design', 'Graphic design'], ['photo editing', 'Photo editing'], ['video editing', 'Video editing'], ['photography', 'Photography'], ['illustration', 'Illustration'], ['presentations', 'Presentation design']]),
    c('food', 'Food & Beverage', [['cooking', 'Cooking & meal prep'], ['baking', 'Baking & pastries'], ['kitchen helper', 'Kitchen & stall helper'], ['catering', 'Catering support'], ['barista', 'Barista & drinks']]),
    c('crafts', 'Crafts & Handmade', [['sewing', 'Sewing & alterations'], ['handmade products', 'Handmade products'], ['printing and packaging', 'Printing & packaging'], ['repair', 'Repair & small fixes']]),
    c('technology', 'Technology', [['web development', 'Web development'], ['it support', 'IT & computer support'], ['testing', 'App & website testing'], ['data labeling', 'Data labeling & annotation'], ['spreadsheets', 'Spreadsheets & automation']]),
    c('events', 'Events', [['event staff', 'Event staff & ushers'], ['setup crew', 'Setup & teardown crew'], ['hosting', 'Hosting & emceeing'], ['registration', 'Registration & guest desk']]),
    c('retail', 'Retail & Sales', [['store assistant', 'Store assistant'], ['online selling', 'Online selling & order handling'], ['sales agent', 'Sales & commission agent'], ['merchandising', 'Merchandising & stocking']]),
    c('home services', 'Home & Community Services', [['cleaning', 'Cleaning & housekeeping'], ['pet care', 'Pet care'], ['gardening', 'Gardening & yard work'], ['laundry', 'Laundry & ironing'], ['handyman', 'Minor repairs & handyman'], ['senior companion', 'Companion for seniors (non-medical)']])
]
export const CATEGORIES = CATEGORY_TREE.map((x) => x.value)
export const LABELS = Object.fromEntries(CATEGORY_TREE.map((x) => [x.value, x.label]))
/** Older names kept working: anything saved before the list was expanded is read as its closest current category. */
export const LEGACY_ALIASES = { tutoring: 'education', logistics: 'delivery' }
const canon = (s) => { const v = String(s).trim().toLowerCase(); return LEGACY_ALIASES[v] || v }
/** Maps old names to current ones and removes repeats, but keeps anything else (used when comparing stored data). */
export const aliasCategories = (list) => [...new Set((Array.isArray(list) ? list : []).map(canon).filter(Boolean))]
/** Lower-cases, maps old names, drops anything not on the list, and removes repeats. */
export const normalizeCategories = (list) => [...new Set((Array.isArray(list) ? list : []).map(canon).filter((v) => CATEGORIES.includes(v)))]
export const subcategoriesOf = (category) => CATEGORY_TREE.find((x) => x.value === canon(category))?.subcategories.map((s) => s.value) || []
export const OTHER_SUBCATEGORY = 'other' // every category also accepts "Other" (the employer can describe it)
export const isValidSubcategory = (category, sub) => { const s = String(sub).trim().toLowerCase(); const subs = subcategoriesOf(category); return subs.includes(s) || (subs.length > 0 && s === OTHER_SUBCATEGORY) }
