import type { ReactNode } from 'react'
import type { Batch, Employee, Student, WalkIn } from './index'
import type { Allocation, Assessment, AttendanceRecord, ClassReport, Fee, Task } from './records'

/** Everything a report can read. Loaded once by the report service. */
export interface ReportData {
  students: Student[]
  walkins: WalkIn[]
  batches: Batch[]
  employees: Employee[]
  fees: Fee[]
  attendance: AttendanceRecord[]
  classReports: ClassReport[]
  tasks: Task[]
  assessments: Assessment[]
  allocations: Allocation[]
}

export interface ReportFilters {
  from: string
  to: string
  course: string
  batch: string
  student: string
  q: string
}

export type FilterKey = 'date' | 'course' | 'batch' | 'student' | 'search'

export interface Metric {
  label: string
  value: string | number
  hint?: string
}

/** A chart described as data. The page decides how to draw it. */
export interface ChartSpec {
  title: string
  kind: 'bar' | 'pie' | 'line'
  data: Record<string, string | number>[] // rows like { name, value } (bar/line may have several series keys)
  series?: { key: string; label: string }[] // defaults to a single "value" series
  money?: boolean // format values as rupees
  note?: string
}

/** One column. `value` feeds sorting and the CSV; `render` (optional) is what the table shows. */
export interface ReportColumn<T> {
  key: string
  header: string
  value: (row: T) => string | number
  render?: (row: T) => ReactNode
}

export interface ReportResult<T> {
  rows: T[]
  metrics: Metric[]
  charts: ChartSpec[]
}

export interface ReportDef<T extends { id: string }> {
  key: string
  title: string
  description: string
  dateLabel?: string // which date the From / To range applies to
  filters: FilterKey[]
  columns: ReportColumn<T>[]
  build: (data: ReportData, filters: ReportFilters) => ReportResult<T>
}