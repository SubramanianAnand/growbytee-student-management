import { fmtDate } from '../../../utils/format'
import { averageRating, attendanceSummary } from '../../../utils/derive'
import { countBy, inRange, matchesText } from '../../../services/reportService'
import type { ReportDef } from '../../../types/reports'

interface Row {
  id: string
  date: string
  batchId: string
  course: string
  trainer: string
  module: string
  topic: string
  marked: number
  present: number
  percent: number | null
  avg: number | null
  taskStatus: string
}

const classReport: ReportDef<Row> = {
  key: 'classes',
  title: 'Class report',
  description: 'Class reports with their attendance, ratings and task status.',
  dateLabel: 'Class date',
  filters: ['date', 'course', 'batch', 'search'],
  columns: [
    { key: 'id', header: 'Report ID', value: r => r.id },
    { key: 'date', header: 'Class date', value: r => r.date, render: r => fmtDate(r.date) },
    { key: 'batch', header: 'Batch', value: r => r.batchId },
    { key: 'course', header: 'Course', value: r => r.course },
    { key: 'trainer', header: 'Trainer', value: r => r.trainer },
    { key: 'module', header: 'Module', value: r => r.module },
    { key: 'topic', header: 'Topic', value: r => r.topic },
    { key: 'attendance', header: 'Attendance %', value: r => r.percent ?? '', render: r => (r.marked ? `${r.present}/${r.marked} (${r.percent}%)` : '—') },
    { key: 'avg', header: 'Average rating', value: r => r.avg ?? '', render: r => (r.avg === null ? '—' : `${r.avg} / 5`) },
    { key: 'task', header: 'Task status', value: r => r.taskStatus },
  ],
  build: (d, f) => {
    const batchById = new Map(d.batches.map(b => [b.id, b]))
    const courseOf = (batchId: string) => batchById.get(batchId)?.course ?? ''
    const trainerName = (id: string) => d.employees.find(e => e.id === id)?.name ?? id

    const kept = d.classReports.filter(
      r =>
        inRange(r.date, f) &&
        (!f.course || courseOf(r.batchId) === f.course) &&
        (!f.batch || r.batchId === f.batch) &&
        matchesText(f, r.topic, r.module, trainerName(r.trainerId), r.batchId),
    )
    const rows: Row[] = kept
      .map(r => {
        const s = attendanceSummary(d.attendance.filter(a => a.batchId === r.batchId && a.date === r.date))
        return {
          id: r.id, date: r.date, batchId: r.batchId, course: courseOf(r.batchId), trainer: trainerName(r.trainerId),
          module: r.module, topic: r.topic, marked: s.total, present: s.present, percent: s.percent,
          avg: averageRating(r.performance), taskStatus: r.taskStatus || 'No task',
        }
      })
      .sort((a, b) => b.date.localeCompare(a.date))

    // Classes with attendance marked but no class report written yet
    const reported = new Set(d.classReports.map(r => `${r.batchId}|${r.date}`))
    const held = new Set(
      d.attendance
        .filter(a => inRange(a.date, f) && (!f.batch || a.batchId === f.batch) && (!f.course || courseOf(a.batchId) === f.course))
        .map(a => `${a.batchId}|${a.date}`),
    )
    const awaiting = [...held].filter(k => !reported.has(k)).length

    const marked = rows.reduce((s, r) => s + r.marked, 0)
    const present = rows.reduce((s, r) => s + r.present, 0)
    const ratings = kept.flatMap(r => r.performance)
    const ratingByBatch = [...new Set(kept.map(r => r.batchId))].sort().map(b => ({
      name: b,
      value: averageRating(kept.filter(r => r.batchId === b).flatMap(r => r.performance)) ?? 0,
    }))

    return {
      rows,
      metrics: [
        { label: 'Class reports', value: rows.length },
        { label: 'Attendance in these classes', value: marked ? `${Math.round((present / marked) * 100)}%` : '—' },
        { label: 'Average rating', value: averageRating(ratings) === null ? '—' : `${averageRating(ratings)} / 5`, hint: 'Across all rated students' },
        { label: 'Awaiting a report', value: awaiting, hint: 'Attendance marked, no report yet' },
      ],
      charts: [
        { title: 'Reports by trainer', kind: 'bar', data: countBy(rows, r => r.trainer) },
        { title: 'Average rating by batch', kind: 'bar', data: ratingByBatch, note: 'Class ratings use the 1 to 5 scale. Batches without ratings show 0.' },
        { title: 'Task status', kind: 'pie', data: countBy(rows, r => r.taskStatus) },
      ],
    }
  },
}

export default classReport