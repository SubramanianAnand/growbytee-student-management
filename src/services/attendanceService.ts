import seed from '../data/attendance.json'
import type { AttendanceRecord } from '../types/records'
import { createService } from './mockStore'

const base = createService<AttendanceRecord>('attendance', seed as AttendanceRecord[], 'ATT-')

export type AttendanceStatus = AttendanceRecord['status']

const sameSlot = (r: AttendanceRecord, studentId: string, batchId: string, date: string) =>
    r.studentId === studentId && r.batchId === batchId && r.date === date

export const attendanceService = {
    ...base,
    /** Refuses a second record for the same student, batch and class date */
    create: async (item: Omit<AttendanceRecord, 'id'>) => {
        const all = await base.getAll()
        if (all.some(r => sameSlot(r, item.studentId, item.batchId, item.date))) {
            throw new Error('Duplicate attendance record')
        }
        return base.create(item)
    },
}

/** Saves one whole class: updates the records that exist, adds the missing ones, never duplicates */
export function saveBatchAttendance(
    batchId: string,
    date: string,
    entries: { studentId: string; status: AttendanceStatus }[],
) {
    return base.mutate(all => {
        const next = [...all]
        let n = all.reduce((m, r) => Math.max(m, parseInt(r.id.slice(4), 10) || 0), 0)
        for (const e of entries) {
            const i = next.findIndex(r => sameSlot(r, e.studentId, batchId, date))
            if (i >= 0) next[i] = { ...next[i], status: e.status }
            else next.unshift({ id: `ATT-${String(++n).padStart(4, '0')}`, studentId: e.studentId, batchId, date, status: e.status })
        }
        return next
    })
}