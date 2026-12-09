import { Badge } from '../../../components/common/ui'
import { PRIORITIES, priorityTone, taskStatusTone } from '../../../utils/constants'
import { isTaskOverdue } from '../../../utils/derive'
import { fmtDate } from '../../../utils/format'
import { countBy, inRange, matchesText } from '../../../services/reportService'
import type { Task } from '../../../types/records'
import type { ReportDef } from '../../../types/reports'

type Row = Task & { student: string; course: string; trainer: string; overdue: boolean }

const taskReport: ReportDef<Row> = {
  key: 'tasks',
  title: 'Task report',
  description: 'Tasks by status, priority and due date, with overdue work flagged.',
  dateLabel: 'Due date',
  filters: ['date', 'course', 'batch', 'student', 'search'],
  columns: [
    { key: 'id', header: 'Task ID', value: r => r.id },
    { key: 'title', header: 'Task', value: r => r.title },
    { key: 'student', header: 'Student', value: r => r.student },
    { key: 'batch', header: 'Batch', value: r => r.batchId },
    { key: 'priority', header: 'Priority', value: r => PRIORITIES.indexOf(r.priority), render: r => <Badge tone={priorityTone[r.priority]}>{r.priority}</Badge> },
    { key: 'assigned', header: 'Assigned', value: r => r.assignedDate, render: r => fmtDate(r.assignedDate) },
    { key: 'due', header: 'Due', value: r => r.dueDate, render: r => fmtDate(r.dueDate) },
    { key: 'status', header: 'Status', value: r => r.status, render: r => <Badge tone={taskStatusTone[r.status]}>{r.status}</Badge> },
    { key: 'overdue', header: 'Overdue', value: r => (r.overdue ? 'Yes' : 'No'), render: r => (r.overdue ? <Badge tone="danger">Overdue</Badge> : 'No') },
    { key: 'trainer', header: 'Trainer', value: r => r.trainer },
    { key: 'remarks', header: 'Trainer remarks', value: r => r.trainerRemarks },
  ],
  build: (d, f) => {
    const studentById = new Map(d.students.map(s => [s.id, s]))
    const rows: Row[] = d.tasks
      .map(t => ({
        ...t,
        student: studentById.get(t.studentId)?.name ?? t.studentId,
        course: studentById.get(t.studentId)?.course ?? '',
        trainer: d.employees.find(e => e.id === t.trainerId)?.name ?? t.trainerId,
        overdue: isTaskOverdue(t),
      }))
      .filter(
        r =>
          inRange(r.dueDate, f) &&
          (!f.course || r.course === f.course) &&
          (!f.batch || r.batchId === f.batch) &&
          (!f.student || r.studentId === f.student) &&
          matchesText(f, r.title, r.student, r.id),
      )
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))

    const count = (s: string) => rows.filter(r => r.status === s).length
    const done = count('Completed')
    const batchIds = [...new Set(rows.map(r => r.batchId))].sort()

    return {
      rows,
      metrics: [
        { label: 'Tasks', value: rows.length },
        { label: 'Completion rate', value: rows.length ? `${Math.round((done / rows.length) * 100)}%` : '—', hint: 'Completed ÷ tasks listed' },
        { label: 'Open', value: count('Not Started') + count('In Progress'), hint: 'Not started or in progress' },
        { label: 'Submitted', value: count('Submitted'), hint: 'Waiting for the trainer' },
        { label: 'Overdue', value: rows.filter(r => r.overdue).length, hint: 'Open and past the due date' },
      ],
      charts: [
        { title: 'Tasks by status', kind: 'pie', data: countBy(rows, r => r.status) },
        { title: 'Tasks by priority', kind: 'bar', data: PRIORITIES.map(p => ({ name: p, value: rows.filter(r => r.priority === p).length })) },
        {
          title: 'Completion rate by batch (%)', kind: 'bar',
          data: batchIds.map(b => {
            const mine = rows.filter(r => r.batchId === b)
            return { name: b, value: Math.round((mine.filter(r => r.status === 'Completed').length / mine.length) * 100) }
          }),
        },
      ],
    }
  },
}

export default taskReport