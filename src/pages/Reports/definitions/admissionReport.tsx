import { fmtDate, inr } from '../../../utils/format'
import { feeTotals } from '../../../utils/derive'
import { countBy, inRange, matchesText, monthCounts } from '../../../services/reportService'
import type { ReportDef } from '../../../types/reports'

interface Row {
  id: string
  name: string
  course: string
  batchId: string
  joiningDate: string
  source: string
  counsellor: string
  finalFee: number
  paid: number
  pending: number
}

const admissionReport: ReportDef<Row> = {
  key: 'admission',
  title: 'Admission report',
  description: 'Admissions in the period with their enquiry source and fee position.',
  dateLabel: 'Joining date',
  filters: ['date', 'course', 'batch', 'search'],
  columns: [
    { key: 'id', header: 'Student ID', value: r => r.id },
    { key: 'name', header: 'Name', value: r => r.name },
    { key: 'course', header: 'Course', value: r => r.course },
    { key: 'batch', header: 'Batch', value: r => r.batchId },
    { key: 'joining', header: 'Joining date', value: r => r.joiningDate, render: r => fmtDate(r.joiningDate) },
    { key: 'source', header: 'Source', value: r => r.source },
    { key: 'counsellor', header: 'Counsellor', value: r => r.counsellor },
    { key: 'finalFee', header: 'Final fee (₹)', value: r => r.finalFee, render: r => inr(r.finalFee) },
    { key: 'paid', header: 'Paid (₹)', value: r => r.paid, render: r => inr(r.paid) },
    { key: 'pending', header: 'Pending (₹)', value: r => r.pending, render: r => inr(r.pending) },
  ],
  build: (d, f) => {
    const rows: Row[] = d.students
      .filter(
        s =>
          inRange(s.joiningDate, f) &&
          (!f.course || s.course === f.course) &&
          (!f.batch || s.batchId === f.batch) &&
          matchesText(f, s.name, s.id),
      )
      .map(s => {
        const fee = d.fees.find(x => x.studentId === s.id)
        const t = fee ? feeTotals(fee) : { finalFee: 0, paid: 0, pending: 0 }
        return {
          id: s.id, name: s.name, course: s.course, batchId: s.batchId, joiningDate: s.joiningDate,
          source: d.walkins.find(w => w.id === s.walkInId)?.source ?? 'Direct',
          counsellor: s.counsellor, ...t,
        }
      })

    const byCourse: Record<string, { name: string; collected: number; pending: number }> = {}
    rows.forEach(r => {
      const row = (byCourse[r.course] ??= { name: r.course, collected: 0, pending: 0 })
      row.collected += r.paid
      row.pending += r.pending
    })
    const sum = (k: 'finalFee' | 'paid' | 'pending') => rows.reduce((a, r) => a + r[k], 0)

    return {
      rows,
      metrics: [
        { label: 'Admissions', value: rows.length },
        { label: 'Total final fees', value: inr(sum('finalFee')) },
        { label: 'Collected', value: inr(sum('paid')) },
        { label: 'Pending', value: inr(sum('pending')) },
      ],
      charts: [
        { title: 'Admissions by month', kind: 'bar', data: monthCounts(rows.map(r => r.joiningDate)) },
        { title: 'Admissions by source', kind: 'pie', data: countBy(rows, r => r.source), note: 'Direct means registered without a walk-in enquiry.' },
        {
          title: 'Fees by course', kind: 'bar', money: true, data: Object.values(byCourse),
          series: [{ key: 'collected', label: 'Collected' }, { key: 'pending', label: 'Pending' }],
        },
      ],
    }
  },
}

export default admissionReport