import { Badge } from '../../../components/common/ui'
import { LEAD_STATUSES, leadTone } from '../../../utils/constants'
import { fmtDate, today } from '../../../utils/format'
import { countBy, inRange, matchesText } from '../../../services/reportService'
import type { WalkIn } from '../../../types'
import type { ReportDef } from '../../../types/reports'

const CLOSED = ['Admission', 'Not Interested']

const enquiryReport: ReportDef<WalkIn> = {
  key: 'enquiry',
  title: 'Enquiry report',
  description: 'Walk-in and online enquiries, their sources and how many became admissions.',
  dateLabel: 'Enquiry date',
  filters: ['date', 'course', 'search'],
  columns: [
    { key: 'id', header: 'Enquiry ID', value: r => r.id },
    { key: 'name', header: 'Name', value: r => r.name },
    { key: 'course', header: 'Course interested', value: r => r.course },
    { key: 'source', header: 'Source', value: r => r.source },
    { key: 'counsellor', header: 'Counsellor', value: r => r.counsellor },
    { key: 'enquiry', header: 'Enquiry date', value: r => r.enquiryDate, render: r => fmtDate(r.enquiryDate) },
    { key: 'follow', header: 'Follow-up date', value: r => r.followUpDate, render: r => fmtDate(r.followUpDate) },
    { key: 'status', header: 'Lead status', value: r => r.status, render: r => <Badge tone={leadTone[r.status]}>{r.status}</Badge> },
    { key: 'location', header: 'Location', value: r => r.location },
    { key: 'mobile', header: 'Mobile', value: r => r.mobile },
  ],
  build: (d, f) => {
    const rows = d.walkins.filter(
      w => inRange(w.enquiryDate, f) && (!f.course || w.course === f.course) && matchesText(f, w.name, w.id, w.mobile, w.email),
    )
    const converted = rows.filter(w => w.status === 'Admission').length
    const overdue = rows.filter(w => !CLOSED.includes(w.status) && w.followUpDate < today()).length
    return {
      rows,
      metrics: [
        { label: 'Enquiries', value: rows.length },
        { label: 'Converted to admission', value: converted },
        { label: 'Conversion rate', value: rows.length ? `${Math.round((converted / rows.length) * 100)}%` : '—', hint: 'Admissions ÷ enquiries' },
        { label: 'Open leads', value: rows.filter(w => !CLOSED.includes(w.status)).length },
        { label: 'Overdue follow-ups', value: overdue },
      ],
      charts: [
        { title: 'Enquiries by source', kind: 'pie', data: countBy(rows, r => r.source) },
        { title: 'Lead status', kind: 'bar', data: LEAD_STATUSES.map(s => ({ name: s, value: rows.filter(r => r.status === s).length })) },
      ],
    }
  },
}

export default enquiryReport