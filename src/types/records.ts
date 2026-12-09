import type { ID } from './index'

export type PaymentMode = 'UPI' | 'Cash' | 'Bank Transfer' | 'Card'

export interface Payment {
  date: string
  amount: number
  mode: PaymentMode
  remarks: string
}

/** One fee record per student. Final fee, paid and pending are calculated, never stored. */
export interface Fee {
  id: ID
  studentId: ID
  courseFee: number
  discount: number
  payments: Payment[]
  nextPaymentDate: string // '' when fully paid
}

export interface AttendanceRecord {
  id: ID
  studentId: ID
  batchId: ID
  date: string
  status: 'Present' | 'Absent' | 'Leave'
}

export interface Allocation {
  id: ID
  employeeId: ID
  targetType: 'Batch' | 'Student'
  targetId: ID
  role: string // what the employee is doing, e.g. "Code mentoring"
  startDate: string
  endDate: string // '' while still active
  status: 'Active' | 'Ended'
  remarks: string
}

export type TaskStatus = 'Not Started' | 'In Progress' | 'Submitted' | 'Completed'

export interface ClassReport {
  id: ID
  date: string
  batchId: ID
  trainerId: ID
  topic: string
  module: string
  description: string
  tasksGiven: string
  taskStatus: TaskStatus | '' // '' when no task was given
  performance: { studentId: ID; rating: number }[] // only students who attended; attendance itself lives in attendance records
  remarks: string
  nextClassPlan: string
}

export type Priority = 'Low' | 'Medium' | 'High'

export interface Task {
  id: ID
  title: string
  description: string
  studentId: ID
  batchId: ID
  trainerId: ID
  assignedDate: string
  dueDate: string
  priority: Priority
  status: TaskStatus
  trainerRemarks: string
  groupId: string // shared by the copies of one batch assignment; '' for a single-student task
}

export interface Assessment {
  id: ID
  studentId: ID
  batchId: ID
  trainerId: ID
  date: string
  technical: number // trainer-rated, 1 to 5
  practical: number
  communication: number
  behaviour: number
  attendancePct: number | null // snapshot on the assessment date; null = no classes marked yet
  taskPct: number | null // snapshot; null = no tasks assigned yet
  remarks: string
}