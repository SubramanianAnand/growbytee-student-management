import { Badge } from '../../../components/common/ui'
import { feeTone, studentTone } from '../../../utils/constants'
import { feeStatus } from '../../../utils/derive'
import { fmtDate } from '../../../utils/format'
import { countBy, inRange, matchesText, monthCounts } from '../../../services/reportService'
import type { Student } from '../../../types'
import type { ReportDef } from '../../../types/reports'

type Row = Student & { fee: string }

const studentReport: ReportDef<Row> = {
  key: 'student',
  title: 'Student report',
  description: 'Every registered student with course, batch, status and fee status.',
  dateLabel: 'Joining date',
  filters: ['date', 'course', 'batch', 'search'],
  columns: [
    { key: 'id', header: 'Student ID', value: r => r.id },
    { key: 'name', header: 'Name', value: r => r.name },
    { key: 'course', header: 'Course', value: r => r.course },
    { key: 'batch', header: 'Batch', value: r => r.batchId },
    { key: 'joining', header: 'Joining date', value: r => r.joiningDate, render: r => fmtDate(r.joiningDate) },
    { key: 'mode', header: 'Mode', value: r => r.mode },
    { key: 'counsellor', header: 'Counsellor', value: r => r.counsellor },
    { key: 'mobile', header: 'Mobile', value: r => r.mobile },
    { key: 'status', header: 'Status', value: r => r.status, render: r => <Badge tone={studentTone[r.status]}>{r.status}</Badge> },
    { key: 'fee', header: 'Fee status', value: r => r.fee, render: r => <Badge tone={feeTone[r.fee]}>{r.fee}</Badge> },
  ],
  build: (d, f) => {
    const rows = d.students
      .filter(
        s =>
          inRange(s.joiningDate, f) &&
          (!f.course || s.course === f.course) &&
          (!f.batch || s.batchId === f.batch) &&
          matchesText(f, s.name, s.id, s.mobile, s.email),
      )
      .map(s => ({ ...s, fee: feeStatus(d.fees.find(x => x.studentId === s.id)) }))
    const count = (st: string) => rows.filter(r => r.status === st).length
    return {
      rows,
      metrics: [
        { label: 'Students', value: rows.length },
        { label: 'Active', value: count('Active') },
        { label: 'On hold', value: count('On Hold') },
        { label: 'Completed or dropped', value: count('Completed') + count('Dropped') },
      ],
      charts: [
        { title: 'Students by course', kind: 'pie', data: countBy(rows, r => r.course) },
        { title: 'Admissions by month', kind: 'bar', data: monthCounts(rows.map(r => r.joiningDate)) },
      ],
    }
  },
}

export default studentReport