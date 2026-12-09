import type { Batch } from '../types'
import { today } from './format'
import type { AttendanceRecord, Fee } from '../types/records'
import { RATING_LABELS } from './constants'

/** Final Fee = Course Fee - Discount; Pending = Final Fee - Paid (as in the assignment) */
export const feeTotals = (f: Fee) => {
  const finalFee = f.courseFee - f.discount
  const paid = f.payments.reduce((sum, p) => sum + p.amount, 0)
  return { finalFee, paid, pending: Math.max(finalFee - paid, 0) }
}

export type FeeStatus = 'Paid' | 'Partial' | 'Pending' | 'No record'
export const feeStatus = (f?: Fee): FeeStatus => {
  if (!f) return 'No record'
  const t = feeTotals(f)
  if (t.pending === 0) return 'Paid'
  return t.paid > 0 ? 'Partial' : 'Pending'
}

/** Course progress = share of the batch schedule that has elapsed (0-100). Explained in the UI later. */
export const scheduleProgress = (b?: Batch, on = today()) => {
  if (!b) return 0
  const s = Date.parse(b.startDate), e = Date.parse(b.endDate), n = Date.parse(on)
  if (n <= s) return 0
  if (n >= e) return 100
  return Math.round(((n - s) / (e - s)) * 100)
}

export const attendanceSummary = (records: AttendanceRecord[]) => {
  const present = records.filter(r => r.status === 'Present').length
  const absent = records.filter(r => r.status === 'Absent').length
  const leave = records.filter(r => r.status === 'Leave').length
  const total = records.length
  // Attendance % = present / classes marked. Leave counts as not present. null when nothing is marked yet.
  return { present, absent, leave, total, percent: total ? Math.round((present / total) * 100) : null }
}

const DAY_INDEX: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }
const addDays = (d: string, n: number) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10)

/** Number of class days (from the batch's weekly days) between two dates, inclusive */
const countClasses = (days: string[], from: string, to: string) => {
  const want = new Set(days.map(d => DAY_INDEX[d]))
  let n = 0
  for (let t = Date.parse(from); t <= Date.parse(to); t += 864e5) if (want.has(new Date(t).getUTCDay())) n++
  return n
}

/** Scheduled classes for one student: completed = joining date through today, pending = tomorrow to batch end */
export const classCounts = (b: Batch | undefined, joined: string, on = today()) => {
  if (!b) return { completed: 0, pending: 0 }
  const from = joined > b.startDate ? joined : b.startDate
  const doneTo = on < b.endDate ? on : b.endDate
  const tomorrow = addDays(on, 1)
  const pendingFrom = tomorrow > from ? tomorrow : from
  return {
    completed: from <= doneTo ? countClasses(b.days, from, doneTo) : 0,
    pending: pendingFrom <= b.endDate ? countClasses(b.days, pendingFrom, b.endDate) : 0,
  }
}

/** Mean of 1-5 ratings to one decimal; null when there are none */
export const averageRating = (items: { rating: number }[]) =>
  items.length ? Math.round((items.reduce((s, i) => s + i.rating, 0) / items.length) * 10) / 10 : null

/** Overdue = still being worked on (not started / in progress) and past its due date. Submitted tasks wait for the trainer, so they are not overdue. */
export const isTaskOverdue = (t: { status: string; dueDate: string }, on = today()) =>
  (t.status === 'Not Started' || t.status === 'In Progress') && t.dueDate < on

/** Percentage to a 1-5 score: pct / 20, one decimal (80% -> 4.0). null stays null. */
export const pctToScore = (pct: number | null) => (pct === null ? null : Math.round(pct / 2) / 10)

interface Scored {
  technical: number
  practical: number
  communication: number
  behaviour: number
  attendancePct: number | null
  taskPct: number | null
}

/** Overall = average of the available scores (4 trainer ratings + attendance + task completion), one decimal.
 *  Works in tenths so rounding is exact. A parameter with no data is left out of the average. */
export const overallScore = (a: Scored) => {
  const tenths = [
    a.technical * 10, a.practical * 10, a.communication * 10, a.behaviour * 10,
    a.attendancePct === null ? null : Math.round(a.attendancePct / 2),
    a.taskPct === null ? null : Math.round(a.taskPct / 2),
  ].filter((x): x is number => x !== null)
  return tenths.length ? Math.round(tenths.reduce((s, x) => s + x, 0) / tenths.length) / 10 : null
}

/** Scale label for the nearest whole score */
export const scoreLabel = (s: number | null) => (s === null ? '' : RATING_LABELS[Math.min(5, Math.max(1, Math.round(s)))])
export const fmtScore = (s: number | null) => (s === null ? '—' : s.toFixed(1))

export const taskCompletionPercent = (tasks: { status: string }[]) =>
  tasks.length ? Math.round((tasks.filter(t => t.status === 'Completed').length / tasks.length) * 100) : null