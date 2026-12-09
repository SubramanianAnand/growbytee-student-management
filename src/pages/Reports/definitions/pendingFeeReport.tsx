import { Badge } from '../../../components/common/ui'
import { feeTotals } from '../../../utils/derive'
import { fmtDate, inr, today } from '../../../utils/format'
import { countBy, inRange, matchesText, sumBy } from '../../../services/reportService'
import type { ReportDef } from '../../../types/reports'

type Timing = 'Overdue' | 'Due in 7 days' | 'Later' | 'No date'
const timingTone = { Overdue: 'danger', 'Due in 7 days': 'warning', Later: 'neutral', 'No date': 'neutral' } as const

interface Row {
  id: string
  studentId: string
  name: string
  course: string
  batchId: string
  mobile: string
  finalFee: number
  paid: number
  pending: number
  nextPayment: string
  daysOverdue: number
  timing: Timing
}

const pendingFeeReport: ReportDef<Row> = {
  key: 'pending',
  title: 'Pending fee report',
  description: 'Students with an outstanding balance, soonest due first.',
  dateLabel: 'Next payment date',
  filters: ['date', 'course', 'batch', 'student', 'search'],
  columns: [
    { key: 'studentId', header: 'Student ID', value: r => r.studentId },
    { key: 'name', header: 'Student', value: r => r.name },
    { key: 'course', header: 'Course', value: r => r.course },
    { key: 'batch', header: 'Batch', value: r => r.batchId },
    { key: 'mobile', header: 'Mobile', value: r => r.mobile },
    { key: 'finalFee', header: 'Final fee (₹)', value: r => r.finalFee, render: r => inr(r.finalFee) },
    { key: 'paid', header: 'Paid (₹)', value: r => r.paid, render: r => inr(r.paid) },
    { key: 'pending', header: 'Pending (₹)', value: r => r.pending, render: r => <span className="font-medium text-amber-700">{inr(r.pending)}</span> },
    { key: 'next', header: 'Next payment', value: r => r.nextPayment, render: r => fmtDate(r.nextPayment) },
    { key: 'timing', header: 'Timing', value: r => r.timing, render: r => <Badge tone={timingTone[r.timing]}>{r.timing}</Badge> },
    { key: 'overdue', header: 'Days overdue', value: r => r.daysOverdue, render: r => (r.daysOverdue > 0 ? r.daysOverdue : '—') },
  ],
  build: (d, f) => {
    const t = today()
    const week = new Date(Date.now() + 7 * 864e5).toLocaleDateString('en-CA')
    const studentById = new Map(d.students.map(s => [s.id, s]))

    const rows: Row[] = []
    d.fees.forEach(fee => {
      const s = studentById.get(fee.studentId)
      if (!s) return
      const totals = feeTotals(fee)
      if (totals.pending === 0) return
      const next = fee.nextPaymentDate
      const timing: Timing = !next ? 'No date' : next < t ? 'Overdue' : next <= week ? 'Due in 7 days' : 'Later'
      rows.push({
        id: fee.id, studentId: s.id, name: s.name, course: s.course, batchId: s.batchId, mobile: s.mobile,
        ...totals, nextPayment: next, timing,
        daysOverdue: timing === 'Overdue' ? Math.round((Date.parse(t) - Date.parse(next)) / 864e5) : 0,
      })
    })

    const filtered = rows
      .filter(
        r =>
          (!f.from && !f.to ? true : !!r.nextPayment && inRange(r.nextPayment, f)) &&
          (!f.course || r.course === f.course) &&
          (!f.batch || r.batchId === f.batch) &&
          (!f.student || r.studentId === f.student) &&
          matchesText(f, r.name, r.studentId, r.mobile),
      )
      .sort((a, b) => (a.nextPayment || '9999').localeCompare(b.nextPayment || '9999'))

    const overdue = filtered.filter(r => r.timing === 'Overdue')
    return {
      rows: filtered,
      metrics: [
        { label: 'Students with dues', value: filtered.length },
        { label: 'Total pending', value: inr(filtered.reduce((s, r) => s + r.pending, 0)) },
        { label: 'Overdue payments', value: overdue.length },
        { label: 'Overdue amount', value: inr(overdue.reduce((s, r) => s + r.pending, 0)) },
      ],
      charts: [
        { title: 'Pending by course', kind: 'bar', money: true, data: sumBy(filtered, r => r.course, r => r.pending) },
        { title: 'Dues by timing', kind: 'pie', data: countBy(filtered, r => r.timing), note: 'Due in 7 days counts from today. Overdue means the next payment date has passed.' },
      ],
    }
  },
}

export default pendingFeeReport