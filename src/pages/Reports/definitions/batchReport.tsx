import { Badge } from '../../../components/common/ui'
import { batchTone } from '../../../utils/constants'
import { attendanceSummary, feeTotals } from '../../../utils/derive'
import { fmtDate, inr } from '../../../utils/format'
import { inRange, matchesText } from '../../../services/reportService'
import type { Batch } from '../../../types'
import type { ReportDef } from '../../../types/reports'

type Row = Batch & {
  trainer: string
  active: number
  fill: number
  attendance: number | null
  reports: number
  pending: number
}

const batchReport: ReportDef<Row> = {
  key: 'batches',
  title: 'Batch report',
  description: 'Seats, attendance, class reports and outstanding fees for each batch.',
  dateLabel: 'Start date',
  filters: ['date', 'course', 'batch', 'search'],
  columns: [
    { key: 'id', header: 'Batch ID', value: r => r.id },
    { key: 'name', header: 'Batch', value: r => r.name },
    { key: 'course', header: 'Course', value: r => r.course },
    { key: 'trainer', header: 'Trainer', value: r => r.trainer },
    { key: 'days', header: 'Days', value: r => r.days.join(', ') },
    { key: 'timing', header: 'Timing', value: r => r.timing },
    { key: 'start', header: 'Start', value: r => r.startDate, render: r => fmtDate(r.startDate) },
    { key: 'end', header: 'End', value: r => r.endDate, render: r => fmtDate(r.endDate) },
    { key: 'status', header: 'Status', value: r => r.status, render: r => <Badge tone={batchTone[r.status]}>{r.status}</Badge> },
    { key: 'active', header: 'Active students', value: r => r.active },
    { key: 'capacity', header: 'Capacity', value: r => r.capacity },
    { key: 'fill', header: 'Seats filled', value: r => r.fill, render: r => `${r.fill}%` },
    { key: 'attendance', header: 'Attendance', value: r => r.attendance ?? '', render: r => (r.attendance === null ? '—' : `${r.attendance}%`) },
    { key: 'reports', header: 'Class reports', value: r => r.reports },
    { key: 'pending', header: 'Fees pending (₹)', value: r => r.pending, render: r => inr(r.pending) },
  ],
  build: (d, f) => {
    const employeeById = new Map(d.employees.map(e => [e.id, e.name]))
    const rows: Row[] = d.batches
      .map(b => {
        const members = d.students.filter(s => s.batchId === b.id)
        const active = members.filter(s => s.status === 'Active').length
        const pending = members.reduce((sum, s) => {
          const fee = d.fees.find(x => x.studentId === s.id)
          return sum + (fee ? feeTotals(fee).pending : 0)
        }, 0)
        return {
          ...b,
          trainer: employeeById.get(b.trainerId) ?? b.trainerId,
          active,
          fill: b.capacity ? Math.round((active / b.capacity) * 100) : 0,
          attendance: attendanceSummary(d.attendance.filter(a => a.batchId === b.id)).percent,
          reports: d.classReports.filter(r => r.batchId === b.id).length,
          pending,
        }
      })
      .filter(
        r =>
          inRange(r.startDate, f) &&
          (!f.course || r.course === f.course) &&
          (!f.batch || r.id === f.batch) &&
          matchesText(f, r.name, r.id, r.trainer),
      )

    const active = rows.reduce((s, r) => s + r.active, 0)
    const capacity = rows.reduce((s, r) => s + r.capacity, 0)
    return {
      rows,
      metrics: [
        { label: 'Batches', value: rows.length },
        { label: 'Running', value: rows.filter(r => r.status === 'Running').length },
        { label: 'Active students', value: active },
        { label: 'Seats filled', value: capacity ? `${Math.round((active / capacity) * 100)}%` : '—', hint: `${active} of ${capacity} seats` },
      ],
      charts: [
        {
          title: 'Enrolled vs capacity', kind: 'bar',
          data: rows.map(r => ({ name: r.id, enrolled: r.active, capacity: r.capacity })),
          series: [{ key: 'enrolled', label: 'Active students' }, { key: 'capacity', label: 'Capacity' }],
        },
        {
          title: 'Attendance by batch (%)', kind: 'bar',
          data: rows.filter(r => r.attendance !== null).map(r => ({ name: r.id, value: r.attendance as number })),
          note: 'Present ÷ classes marked. Batches with no attendance yet are left out.',
        },
        { title: 'Fees pending by batch', kind: 'bar', money: true, data: rows.map(r => ({ name: r.id, value: r.pending })) },
      ],
    }
  },
}

export default batchReport