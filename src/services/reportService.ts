import { allocationService } from './allocationService'
import { assessmentService } from './assessmentService'
import { attendanceService } from './attendanceService'
import { batchService } from './batchService'
import { classReportService } from './classReportService'
import { employeeService } from './employeeService'
import { feeService } from './feeService'
import { studentService } from './studentService'
import { taskService } from './taskService'
import { walkinService } from './walkinService'
import type { ReportData, ReportFilters } from '../types/reports'

export async function loadReportData(): Promise<ReportData> {
  const [students, walkins, batches, employees, fees, attendance, classReports, tasks, assessments, allocations] = await Promise.all([
    studentService.getAll(), walkinService.getAll(), batchService.getAll(), employeeService.getAll(), feeService.getAll(),
    attendanceService.getAll(), classReportService.getAll(), taskService.getAll(), assessmentService.getAll(), allocationService.getAll(),
  ])
  return { students, walkins, batches, employees, fees, attendance, classReports, tasks, assessments, allocations }
}

export const EMPTY_FILTERS: ReportFilters = { from: '', to: '', course: '', batch: '', student: '', q: '' }

/** True when a date falls inside the From / To range (either end may be empty) */
export const inRange = (date: string, f: ReportFilters) => (!f.from || date >= f.from) && (!f.to || date <= f.to)

/** True when the search text appears in any of the given fields (or no search text is set) */
export const matchesText = (f: ReportFilters, ...fields: string[]) => {
  const q = f.q.trim().toLowerCase()
  return !q || fields.some(x => x.toLowerCase().includes(q))
}

/** [{ name, value }] counts for a pie or bar chart */
export function countBy<T>(items: T[], key: (item: T) => string) {
  const m = new Map<string, number>()
  items.forEach(i => m.set(key(i), (m.get(key(i)) ?? 0) + 1))
  return [...m.entries()].map(([name, value]) => ({ name, value }))
}

/** Counts per calendar month, in date order, labelled like "Apr 26" */
export function monthCounts(dates: string[]) {
  const m: Record<string, number> = {}
  dates.forEach(d => {
    const k = d.slice(0, 7)
    m[k] = (m[k] ?? 0) + 1
  })
  return Object.keys(m)
    .sort()
    .map(k => ({ name: new Date(`${k}-01`).toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' }), value: m[k] }))
}

/** [{ name, value }] where value is the sum of `amount` per key (for money charts) */
export function sumBy<T>(items: T[], key: (item: T) => string, amount: (item: T) => number) {
  const m = new Map<string, number>()
  items.forEach(i => m.set(key(i), (m.get(key(i)) ?? 0) + amount(i)))
  return [...m.entries()].map(([name, value]) => ({ name, value }))
}

/** Amount totals per calendar month, in date order, labelled like "Apr 26" */
export function monthTotals(entries: { date: string; amount: number }[]) {
  const m: Record<string, number> = {}
  entries.forEach(e => {
    const k = e.date.slice(0, 7)
    m[k] = (m[k] ?? 0) + e.amount
  })
  return Object.keys(m)
    .sort()
    .map(k => ({ name: new Date(`${k}-01`).toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' }), value: m[k] }))
}