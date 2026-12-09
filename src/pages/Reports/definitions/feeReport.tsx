import { fmtDate, inr } from '../../../utils/format'
import { inRange, matchesText, monthTotals, sumBy } from '../../../services/reportService'
import type { ReportDef } from '../../../types/reports'

interface Row {
  id: string
  date: string
  studentId: string
  name: string
  course: string
  batchId: string
  amount: number
  mode: string
  remarks: string
}

const feeReport: ReportDef<Row> = {
  key: 'fees',
  title: 'Fee report',
  description: 'Every payment received: when, from whom, how much and by which mode.',
  dateLabel: 'Payment date',
  filters: ['date', 'course', 'batch', 'student', 'search'],
  columns: [
    { key: 'date', header: 'Payment date', value: r => r.date, render: r => fmtDate(r.date) },
    { key: 'studentId', header: 'Student ID', value: r => r.studentId },
    { key: 'name', header: 'Student', value: r => r.name },
    { key: 'course', header: 'Course', value: r => r.course },
    { key: 'batch', header: 'Batch', value: r => r.batchId },
    { key: 'amount', header: 'Amount (₹)', value: r => r.amount, render: r => inr(r.amount) },
    { key: 'mode', header: 'Mode', value: r => r.mode },
    { key: 'remarks', header: 'Remarks', value: r => r.remarks },
  ],
  build: (d, f) => {
    const studentById = new Map(d.students.map(s => [s.id, s]))
    const all: Row[] = []
    d.fees.forEach(fee => {
      const s = studentById.get(fee.studentId)
      if (!s) return
      fee.payments.forEach((p, i) =>
        all.push({ id: `${fee.id}-${i + 1}`, date: p.date, studentId: s.id, name: s.name, course: s.course, batchId: s.batchId, amount: p.amount, mode: p.mode, remarks: p.remarks }),
      )
    })
    const rows = all
      .filter(
        r =>
          inRange(r.date, f) &&
          (!f.course || r.course === f.course) &&
          (!f.batch || r.batchId === f.batch) &&
          (!f.student || r.studentId === f.student) &&
          matchesText(f, r.name, r.studentId, r.remarks, r.mode),
      )
      .sort((a, b) => b.date.localeCompare(a.date))

    const total = rows.reduce((s, r) => s + r.amount, 0)
    return {
      rows,
      metrics: [
        { label: 'Payments', value: rows.length },
        { label: 'Collected', value: inr(total) },
        { label: 'Average payment', value: rows.length ? inr(Math.round(total / rows.length)) : '—' },
        { label: 'Students paying', value: new Set(rows.map(r => r.studentId)).size },
      ],
      charts: [
        { title: 'Collections by month', kind: 'bar', money: true, data: monthTotals(rows) },
        { title: 'Collections by payment mode', kind: 'pie', money: true, data: sumBy(rows, r => r.mode, r => r.amount) },
        { title: 'Collections by course', kind: 'bar', money: true, data: sumBy(rows, r => r.course, r => r.amount) },
      ],
    }
  },
}

export default feeReport