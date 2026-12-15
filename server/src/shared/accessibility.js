// Disability types (as the PWD ID groups them) and what a job physically requires. Used to keep work that cannot suit a
// verified PWD out of their recommendations and to flag it in Browse. This is a convenience, never a barrier:
// the person can always show everything and apply to anything. Only concrete, physical demands are matched. Types that
// would need guesswork about a person (intellectual, psychosocial, learning, chronic illness) never hide any job.

export const DISABILITY_TYPES = [
  { value: 'VISUAL', label: 'Visual impairment', hint: 'Blind or low vision' },
  { value: 'HEARING', label: 'Hearing impairment', hint: 'Deaf or hard of hearing' },
  { value: 'SPEECH', label: 'Speech impairment', hint: 'Difficulty speaking' },
  { value: 'PHYSICAL_LOWER', label: 'Mobility (legs or lower body)', hint: 'Difficulty walking, standing or travelling' },
  { value: 'PHYSICAL_UPPER', label: 'Arm or hand impairment', hint: 'Limited use of arms or hands' },
  { value: 'INTELLECTUAL', label: 'Intellectual disability', hint: 'No jobs are hidden for this type' },
  { value: 'PSYCHOSOCIAL', label: 'Psychosocial disability', hint: 'No jobs are hidden for this type' },
  { value: 'LEARNING', label: 'Learning disability', hint: 'No jobs are hidden for this type' },
  { value: 'CHRONIC_ILLNESS', label: 'Chronic illness', hint: 'No jobs are hidden for this type' },
  { value: 'OTHER', label: 'Other', hint: 'No jobs are hidden for this type' }
]
export const DISABILITY_VALUES = DISABILITY_TYPES.map((d) => d.value)

export const WORK_DEMANDS = [
  { value: 'CLEAR_VISION', label: 'Clear vision', hint: 'Reading screens, documents or small print' },
  { value: 'HEARING_CALLS', label: 'Hearing / phone calls', hint: 'Taking calls or hearing spoken instructions' },
  { value: 'SPEAKING', label: 'Speaking', hint: 'Talking to customers, teaching, presenting' },
  { value: 'WALKING_STANDING', label: 'Walking or standing for long', hint: 'On your feet most of the time' },
  { value: 'LIFTING', label: 'Lifting or carrying', hint: 'Heavy items or physical effort' },
  { value: 'HAND_DEXTERITY', label: 'Use of hands and arms', hint: 'Fine or repeated hand work, typing, crafting' },
  { value: 'FIELD_TRAVEL', label: 'Travelling around', hint: 'Going to several places during the job' },
  { value: 'DRIVING', label: 'Driving or riding', hint: 'Operating a vehicle' }
]
export const DEMAND_VALUES = WORK_DEMANDS.map((d) => d.value)

// Which demands cannot be met for each type
export const CONFLICTS = {
  VISUAL: ['CLEAR_VISION', 'DRIVING'],
  HEARING: ['HEARING_CALLS'],
  SPEECH: ['SPEAKING'],
  PHYSICAL_LOWER: ['WALKING_STANDING', 'LIFTING', 'FIELD_TRAVEL', 'DRIVING'],
  PHYSICAL_UPPER: ['HAND_DEXTERITY', 'LIFTING', 'DRIVING']
}

export const parseTypes = (input) => {
  const list = Array.isArray(input) ? input : String(input ?? '').split(',')
  return [...new Set(list.map((s) => String(s).trim().toUpperCase()).filter((s) => DISABILITY_VALUES.includes(s)))]
}
export const parseDemands = (input) => [...new Set((Array.isArray(input) ? input : []).map((s) => String(s).trim().toUpperCase()).filter((s) => DEMAND_VALUES.includes(s)))]

/** The listing's demands that this person's verified types cannot meet. Empty = no conflict. */
export const conflictsFor = (types = [], demands = []) => {
  const blocked = new Set(types.flatMap((t) => CONFLICTS[t] || []))
  return (demands || []).filter((d) => blocked.has(d))
}
