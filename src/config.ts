/** The year this planner covers. Everything date-bound reads it from here. */
export const YEAR = 2027
export const GLASSES_PER_DAY = 8

export const MOODS = [
  { value: 1, label: 'Rough', color: '#8a7fd1' },
  { value: 2, label: 'Low', color: '#6fa8e8' },
  { value: 3, label: 'Okay', color: '#6cc5a4' },
  { value: 4, label: 'Good', color: '#f3c14f' },
  { value: 5, label: 'Great', color: '#f2866f' },
] as const

export const HABIT_COLORS = ['#ee8f7c', '#e8c552', '#74b981', '#7aa5e6', '#a48fe6', '#e58fbb', '#5fbcb0', '#eda55d']
export const HABIT_EMOJI = [
  '🌿', '💧', '📖', '✏️', '🧘', '🏃', '💪', '😴', '💊', '📵', '🥗', '🧹',
  '🎨', '🎸', '🌍', '💰', '🙏', '☀️', '🚲', '🐕', '🪴', '🧠', '☎️', '✨',
]
export const WORKOUTS = ['Walk', 'Run', 'Gym', 'Yoga', 'Pilates', 'Dance', 'Cycle', 'Swim', 'Other']
export const WORKOUT_MINUTES = [15, 30, 45, 60, 90]
export const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snack'] as const
export const CONTENT_STATUS = ['Idea', 'Draft', 'Scheduled', 'Posted'] as const
export const EXPENSE_CATEGORIES = ['Home', 'Food', 'Transport', 'Health', 'Fun', 'Shopping', 'Bills', 'Other']
export const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Gift', 'Other']
/** A first guess from the device's region; it can be changed in Settings. */
export const guessCurrency = (locale: string): string => {
  const region = locale.split('-')[1] ?? ''
  const own: Record<string, string> = { US: 'USD', GB: 'GBP', IN: 'INR', AU: 'AUD', CA: 'CAD', JP: 'JPY', CH: 'CHF', SG: 'SGD', AE: 'AED', ZA: 'ZAR', BR: 'BRL' }
  return own[region] ?? (['DE', 'FR', 'ES', 'IT', 'NL', 'IE', 'PT', 'BE', 'AT', 'FI', 'GR'].includes(region) ? 'EUR' : 'USD')
}
export const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'AUD', 'CAD', 'JPY', 'CHF', 'SGD', 'AED', 'ZAR', 'BRL']
