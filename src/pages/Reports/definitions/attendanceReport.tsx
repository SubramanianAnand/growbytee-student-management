import { Badge } from '../../../components/common/ui'
import { attendanceSummary } from '../../../utils/derive'
import { inRange, matchesText } from '../../../services/reportService'
import type { ReportDef } from '../../../types/reports'

type Tone = 'success' | 'warning' | 'danger' | 'neutral'
const tone = (p: number | null): Tone => (p === null ? 'neutral' : p >= 75 ? 'success' : p >= 60 ? 'warning' : 'danger')
const shortDate = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })

interface Row {
  id: string
  name: string
  course: string
  batchId: string
  total: number
  present: number
  absent: number
  leave: number
  percent: number | null
}

const attendanceReport: ReportDef<Row> = {
  key: 'attendance',
  title: 'Attendance report',
  description: 'Attendance per student for the chosen period, lowest first.',
  dateLabel: 'Class date',
  filters: ['date', 'course', 'batch', 'student', 'search'],
  columns: [
    { key: 'id', header: 'Student ID', value: r => r.id },
    { key: 'name', header: 'Student', value: r => r.name },
    { key: 'course', header: 'Course', value: r => r.course },
    { key: 'batch', header: 'Batch', value: r => r.batchId },
    { key: 'total', header: 'Classes marked', value: r => r.total },
    { key: 'present', header: 'Present', value: r => r.present },
    { key: 'absent', header: 'Absent', value: r => r.absent },
    { key: 'leave', header: 'Leave', value: r => r.leave },
    {
      key: 'percent', header: 'Attendance %', value: r => r.percent ?? '',
      render: r => <Badge tone={tone(r.percent)}>{r.percent === null ? '—' : `${r.percent}%`}</Badge>,
    },
  ],
  build: (d, f) => {
    const students = d.students.filter(
      s =>
        (!f.course || s.course === f.course) &&
        (!f.batch || s.batchId === f.batch) &&
        (!f.student || s.id === f.student) &&
        matchesText(f, s.name, s.id),
    )
    const ids = new Set(students.map(s => s.id))
    const recs = d.attendance.filter(a => ids.has(a.studentId) && inRange(a.date, f) && (!f.batch || a.batchId === f.batch))

    const rows: Row[] = students
      .map(s => ({ id: s.id, name: s.name, course: s.course, batchId: s.batchId, ...attendanceSummary(recs.filter(r => r.studentId === s.id)) }))
      .sort((a, b) => (a.percent ?? 101) - (b.percent ?? 101) || a.name.localeCompare(b.name))

    const all = attendanceSummary(recs)
    const classes = new Set(recs.map(r => `${r.batchId}|${r.date}`)).size
    const batchIds = [...new Set(recs.map(r => r.batchId))].sort()
    const dates = [...new Set(recs.map(r => r.date))].sort()

    return {
      rows,
      metrics: [
        { label: 'Classes held', value: classes, hint: 'Batch and date combinations marked' },
        { label: 'Attendance', value: all.percent === null ? '—' : `${all.percent}%`, hint: `${all.present} present of ${all.total} marked` },
        { label: 'Absent', value: all.absent },
        { label: 'On leave', value: all.leave },
        { label: 'Students below 75%', value: rows.filter(r => r.percent !== null && r.percent < 75).length, hint: '75% is a common institute threshold' },
      ],
      charts: [
        { title: 'Attendance by batch (%)', kind: 'bar', data: batchIds.map(b => ({ name: b, value: attendanceSummary(recs.filter(r => r.batchId === b)).percent ?? 0 })) },
        {
          title: 'Present, absent and leave', kind: 'pie',
          data: [
            { name: 'Present', value: all.present },
            { name: 'Absent', value: all.absent },
            { name: 'Leave', value: all.leave },
          ].filter(x => x.value > 0),
        },
        {
          title: 'Daily attendance (%)', kind: 'line',
          data: dates.map(dt => ({ name: shortDate(dt), value: attendanceSummary(recs.filter(r => r.date === dt)).percent ?? 0 })),
          note: 'Present ÷ students marked that day. A leave counts as not present.',
        },
      ],
    }
  },
}

export default attendanceReport