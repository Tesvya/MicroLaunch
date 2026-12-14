// The one list of work categories (same as server/src/shared/categories.js; tests/categories.mjs checks they match).
// Listings pick one; job seekers tick the ones they like. The recommender matches them by exact name.
export const CATEGORIES = [
  { value: 'writing', label: 'Writing' },
  { value: 'marketing', label: 'Marketing' },
  { value: 'tutoring', label: 'Tutoring' },
  { value: 'education', label: 'Education' },
  { value: 'delivery', label: 'Delivery' },
  { value: 'logistics', label: 'Logistics' },
  { value: 'finance', label: 'Finance' },
  { value: 'admin support', label: 'Admin support' },
  { value: 'design', label: 'Design' },
  { value: 'food', label: 'Food' },
  { value: 'crafts', label: 'Crafts' },
  { value: 'technology', label: 'Technology' },
  { value: 'events', label: 'Events' }
]
export const CATEGORY_VALUES = CATEGORIES.map((c) => c.value)
