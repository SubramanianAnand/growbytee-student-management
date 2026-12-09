export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'brand'
export const COURSES: Record<string, { duration: string; fee: number }> = {
  'Full Stack Development': { duration: '12 months', fee: 60000 },
  'Data Analytics': { duration: '7 months', fee: 48000 },
  'UI/UX Design': { duration: '6 months', fee: 40000 },
  'Digital Marketing': { duration: '3 months', fee: 30000 },
}
export const COURSE_NAMES = Object.keys(COURSES)
export const SOURCES = ['Walk-in', 'Website', 'Google', 'Instagram', 'Referral'] as const
export const LEAD_STATUSES = ['New', 'Contacted', 'Counselling', 'Interested', 'Admission', 'Not Interested'] as const
export const MODES = ['Online', 'Offline', 'Hybrid'] as const
export const GENDERS = ['Male', 'Female', 'Other'] as const
export const STUDENT_STATUSES = ['Active', 'Completed', 'On Hold', 'Dropped'] as const
export const QUALIFICATIONS = ['Diploma', 'B.Sc', 'B.Com', 'BBA', 'BCA', 'B.E. / B.Tech', 'B.Des', 'MBA', 'M.Sc', 'Other']
export const leadTone: Record<string, Tone> = { New: 'info', Contacted: 'neutral', Counselling: 'warning', Interested: 'brand', Admission: 'success', 'Not Interested': 'danger' }
export const studentTone: Record<string, Tone> = { Active: 'success', Completed: 'info', 'On Hold': 'warning', Dropped: 'danger' }
export const feeTone: Record<string, Tone> = { Paid: 'success', Partial: 'warning', Pending: 'danger', 'No record': 'neutral' }
export const PAYMENT_MODES = ['UPI', 'Cash', 'Bank Transfer', 'Card'] as const
export const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const
export const BATCH_STATUSES = ['Upcoming', 'Running', 'Completed'] as const
export const COURSE_CODES: Record<string, string> = {
  'Full Stack Development': 'FS',
  'Data Analytics': 'DA',
  'UI/UX Design': 'UX',
  'Digital Marketing': 'DM',
}
export const batchTone: Record<string, Tone> = { Upcoming: 'info', Running: 'success', Completed: 'neutral' }
export const EMPLOYEE_TYPES = ['Trainer', 'Developer', 'Designer', 'Video Editor', 'Digital Marketing', 'Counsellor'] as const
export const STUDENT_ALLOCATABLE: string[] = ['Trainer', 'Developer', 'Counsellor']
export const TASK_STATUSES = ['Not Started', 'In Progress', 'Submitted', 'Completed'] as const
export const RATING_LABELS: Record<number, string> = {
  1: 'Needs improvement',
  2: 'Below expectations',
  3: 'Meets expectations',
  4: 'Good',
  5: 'Excellent',
}
export const PRIORITIES = ['Low', 'Medium', 'High'] as const
export const priorityTone: Record<string, Tone> = { Low: 'neutral', Medium: 'warning', High: 'danger' }
export const taskStatusTone: Record<string, Tone> = { 'Not Started': 'neutral', 'In Progress': 'info', Submitted: 'warning', Completed: 'success' }
export const TRAINER_PARAMS = [
  { key: 'technical', label: 'Technical Knowledge' },
  { key: 'practical', label: 'Practical Skills' },
  { key: 'communication', label: 'Communication' },
  { key: 'behaviour', label: 'Behaviour' },
] as const