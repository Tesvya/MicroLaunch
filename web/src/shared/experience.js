// What each experience level means, in plain words. The same four levels are used for a worker's profile and for what a listing asks for,
// and the recommender ranks them NONE < BEGINNER < INTERMEDIATE < EXPERIENCED. Change the wording here and it updates everywhere.
export const EXPERIENCE_LEVELS = [
  { value: 'NONE', label: 'No prior experience', short: 'None', worker: 'You have not done this kind of work before. Everyone starts here.', listing: 'Anyone can apply. No experience needed, and you are happy to show new people what to do.' },
  { value: 'BEGINNER', label: 'Beginner', short: 'Beginner (under 6 months)', worker: 'Under 6 months of this kind of work, or only school projects, personal practice or occasional help. You can do simple tasks with some guidance.', listing: 'Some basic experience is enough: under 6 months, school projects or personal practice. Simple tasks, with guidance.' },
  { value: 'INTERMEDIATE', label: 'Intermediate', short: 'Intermediate (6 months to 2 years)', worker: '6 months to 2 years of regular work or paid gigs. You can do most tasks on your own.', listing: 'Applicants should have 6 months to 2 years of regular work or paid gigs and handle most tasks on their own.' },
  { value: 'EXPERIENCED', label: 'Experienced', short: 'Experienced (over 2 years)', worker: 'More than 2 years of regular work. You work independently, handle tricky cases and can guide others.', listing: 'Applicants should have over 2 years of regular work, work without supervision and handle tricky cases.' }
]
export const levelOf = (value) => EXPERIENCE_LEVELS.find((l) => l.value === value) || EXPERIENCE_LEVELS[0]
