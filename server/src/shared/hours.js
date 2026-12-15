// Hours can be entered per day or per week. Matching always works on hours per week, so a per-day figure is
// multiplied by the number of days (the days the person is free, or the days the job runs; 5 when none are chosen).
export const HOURS_UNITS = ['WEEK', 'DAY']
export const DEFAULT_DAYS = 5
export const weeklyHours = (value, unit = 'WEEK', dayCount = 0) => {
    const v = Math.max(0, Number(value) || 0)
    const total = unit === 'DAY' ? v * (dayCount > 0 ? dayCount : DEFAULT_DAYS) : v
    return Math.min(168, Math.round(total * 10) / 10)
}
