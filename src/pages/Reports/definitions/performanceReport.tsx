import { Badge } from '../../../components/common/ui'
import { fmtScore, overallScore, pctToScore, scoreLabel } from '../../../utils/derive'
import { fmtDate } from '../../../utils/format'
import { countBy, inRange, matchesText } from '../../../services/reportService'
import type { ReportDef } from '../../../types/reports'

type Tone = 'success' | 'info' | 'warning' | 'danger' | 'neutral'
const scoreTone = (s: number | null): Tone => (s === null ? 'neutral' : s >= 4 ? 'success' : s >= 3 ? 'info' : s >= 2 ? 'warning' : 'danger')

/** Average to one decimal, computed in whole tenths so rounding is exact */
const avgOf = (vals: (number | null)[]) => {
  const v = vals.filter((x): x is number => x !== null)
  return v.length ? Math.round(v.reduce((s, x) => s + Math.round(x * 10), 0) / v.length) / 10 : 0
}

interface Row {
  id: string
  date: string
  studentId: string
  name: string
  course: string
  batchId: string
  trainer: string
  technical: number
  practical: number
  communication: number
  behaviour: number
  attendance: number | null
  tasks: number | null
  overall: number | null
  level: string
  remarks: string
}

const performanceReport: ReportDef<Row> = {
  key: 'performance',
  title: 'Performance report',
  description: 'Assessments with every parameter score and the overall result.',
  dateLabel: 'Assessment date',
  filters: ['date', 'course', 'batch', 'student', 'search'],
  columns: [
    { key: 'date', header: 'Assessment date', value: r => r.date, render: r => fmtDate(r.date) },
    { key: 'studentId', header: 'Student ID', value: r => r.studentId },
    { key: 'name', header: 'Student', value: r => r.name },
    { key: 'batch', header: 'Batch', value: r => r.batchId },
    { key: 'technical', header: 'Technical Knowledge', value: r => r.technical },
    { key: 'practical', header: 'Practical Skills', value: r => r.practical },
    { key: 'communication', header: 'Communication', value: r => r.communication },
    { key: 'behaviour', header: 'Behaviour', value: r => r.behaviour },
    { key: 'attendance', header: 'Attendance score', value: r => r.attendance ?? '', render: r => fmtScore(r.attendance) },
    { key: 'tasks', header: 'Task completion score', value: r => r.tasks ?? '', render: r => fmtScore(r.tasks) },
    { key: 'overall', header: 'Overall', value: r => r.overall ?? '', render: r => fmtScore(r.overall) },
    { key: 'level', header: 'Level', value: r => r.level, render: r => <Badge tone={scoreTone(r.overall)}>{r.level || '—'}</Badge> },
    { key: 'trainer', header: 'Assessed by', value: r => r.trainer },
    { key: 'remarks', header: 'Trainer remarks', value: r => r.remarks },
  ],
  build: (d, f) => {
    const studentById = new Map(d.students.map(s => [s.id, s]))
    const rows: Row[] = []
    d.assessments.forEach(a => {
      const s = studentById.get(a.studentId)
      if (!s) return
      const overall = overallScore(a)
      rows.push({
        id: a.id, date: a.date, studentId: s.id, name: s.name, course: s.course, batchId: a.batchId,
        trainer: d.employees.find(e => e.id === a.trainerId)?.name ?? a.trainerId,
        technical: a.technical, practical: a.practical, communication: a.communication, behaviour: a.behaviour,
        attendance: pctToScore(a.attendancePct), tasks: pctToScore(a.taskPct), overall, level: scoreLabel(overall), remarks: a.remarks,
      })
    })
    const filtered = rows
      .filter(
        r =>
          inRange(r.date, f) &&
          (!f.course || r.course === f.course) &&
          (!f.batch || r.batchId === f.batch) &&
          (!f.student || r.studentId === f.student) &&
          matchesText(f, r.name, r.studentId, r.remarks),
      )
      .sort((a, b) => b.date.localeCompare(a.date))

    // Each student counted once, by their latest assessment inside the filters (rows are newest first)
    const seen = new Set<string>()
    const latest = filtered.filter(r => (seen.has(r.studentId) ? false : (seen.add(r.studentId), true)))
    const avgOverall = avgOf(filtered.map(r => r.overall))

    return {
      rows: filtered,
      metrics: [
        { label: 'Assessments', value: filtered.length },
        { label: 'Students assessed', value: new Set(filtered.map(r => r.studentId)).size },
        { label: 'Average overall', value: filtered.length ? `${avgOverall.toFixed(1)} / 5` : '—', hint: 'Across the assessments listed' },
        { label: 'Good or better', value: filtered.filter(r => r.overall !== null && Math.round(r.overall) >= 4).length, hint: 'Overall rounds to 4 or 5' },
        { label: 'Below 3.0 overall', value: filtered.filter(r => r.overall !== null && r.overall < 3).length },
      ],
      charts: [
        {
          title: 'Average score by parameter', kind: 'bar',
          data: [
            { name: 'Technical', value: avgOf(filtered.map(r => r.technical)) },
            { name: 'Practical', value: avgOf(filtered.map(r => r.practical)) },
            { name: 'Communication', value: avgOf(filtered.map(r => r.communication)) },
            { name: 'Behaviour', value: avgOf(filtered.map(r => r.behaviour)) },
            { name: 'Attendance', value: avgOf(filtered.map(r => r.attendance)) },
            { name: 'Tasks', value: avgOf(filtered.map(r => r.tasks)) },
            { name: 'Overall', value: avgOverall },
          ],
          note: 'Scores are out of 5. Attendance and Tasks = percentage ÷ 20. Overall = average of the available scores.',
        },
        { title: 'Students by performance level', kind: 'pie', data: countBy(latest, r => r.level || 'Not scored'), note: 'Each student counted once, by their latest assessment in the filters.' },
        {
          title: 'Average overall by batch', kind: 'bar',
          data: [...new Set(filtered.map(r => r.batchId))].sort().map(b => ({ name: b, value: avgOf(filtered.filter(r => r.batchId === b).map(r => r.overall)) })),
        },
      ],
    }
  },
}

export default performanceReport