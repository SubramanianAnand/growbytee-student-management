import type { AttendanceStatus } from '../../services/attendanceService'

export const OPTIONS: AttendanceStatus[] = ['Present', 'Absent', 'Leave']
export const ACTIVE: Record<AttendanceStatus, string> = {
  Present: 'border-emerald-600 bg-emerald-600 text-white',
  Absent: 'border-rose-600 bg-rose-600 text-white',
  Leave: 'border-amber-500 bg-amber-500 text-white',
}