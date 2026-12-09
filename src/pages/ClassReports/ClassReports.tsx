import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react'
import { attendanceService } from '../../services/attendanceService'
import { batchService } from '../../services/batchService'
import { classReportService } from '../../services/classReportService'
import { employeeService } from '../../services/employeeService'
import { useLoad } from '../../hooks/useLoad'
import { useToast } from '../../components/common/Toast'
import { Badge, Button, Card, ConfirmDialog, EmptyState, PageHeader } from '../../components/common/ui'
import { DataTable, type Column } from '../../components/common/DataTable'
import { FilterSelect, SearchBox, inputCls } from '../../components/common/Field'
import { attendanceSummary, averageRating } from '../../utils/derive'
import { fmtDate } from '../../utils/format'
import type { Batch, Employee } from '../../types'
import type { AttendanceRecord, ClassReport } from '../../types/records'

const load = () => Promise.all([classReportService.getAll(), batchService.getAll(), employeeService.getAll(), attendanceService.getAll()])

interface Row extends ClassReport {
  marked: number
  present: number
  percent: number | null
  avg: number | null
}

const taskTone = { 'Not Started': 'neutral', 'In Progress': 'info', Submitted: 'warning', Completed: 'success' } as const
const EMPTY = { q: '', batch: '', trainer: '', topic: '', from: '', to: '' }

const Stat = ({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) => (
  <Card className="!p-4">
    <p className="text-sm text-muted">{label}</p>
    <p className="mt-1 text-2xl font-semibold">{value}</p>
    {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
  </Card>
)

const linkBtn = 'rounded-md p-1.5 text-muted hover:bg-slate-100 hover:text-ink'

export default function ClassReports() {
  const toast = useToast()
  const { data, loading, error, reload } = useLoad<[ClassReport[], Batch[], Employee[], AttendanceRecord[]]>(load, [[], [], [], []])
  const [reports, batches, employees, attendance] = data
  const trainerName = (id: string) => employees.find(e => e.id === id)?.name ?? id

  const [f, setF] = useState(EMPTY)
  const set = (k: keyof typeof f) => (v: string) => setF(s => ({ ...s, [k]: v }))
  const [deleting, setDeleting] = useState<ClassReport | null>(null)

  const all: Row[] = reports
    .map(r => {
      const s = attendanceSummary(attendance.filter(a => a.batchId === r.batchId && a.date === r.date))
      return { ...r, marked: s.total, present: s.present, percent: s.percent, avg: averageRating(r.performance) }
    })
    .sort((a, b) => b.date.localeCompare(a.date))

  const q = f.q.trim().toLowerCase()
  const rows = all.filter(
    r =>
      (!q || [r.topic, r.module, r.description, trainerName(r.trainerId)].some(x => x.toLowerCase().includes(q))) &&
      (!f.batch || r.batchId === f.batch) &&
      (!f.trainer || r.trainerId === f.trainer) &&
      (!f.topic || r.topic === f.topic) &&
      (!f.from || r.date >= f.from) &&
      (!f.to || r.date <= f.to),
  )

  // Classes that have attendance but no report yet
  const reported = new Set(reports.map(r => `${r.batchId}|${r.date}`))
  const awaiting = [...new Set(attendance.map(a => `${a.batchId}|${a.date}`))].filter(k => !reported.has(k)).sort().reverse()

  const totalMarked = all.reduce((s, r) => s + r.marked, 0)
  const totalPresent = all.reduce((s, r) => s + r.present, 0)
  const overall = averageRating(reports.flatMap(r => r.performance))

  const remove = async () => {
    if (!deleting) return
    try {
      await classReportService.delete(deleting.id)
      toast('Class report deleted')
      setDeleting(null)
      await reload()
    } catch {
      toast('Could not delete the report. Try again.', false)
    }
  }

  const columns: Column<Row>[] = [
    { key: 'date', header: 'Date', sort: r => r.date, render: r => fmtDate(r.date), className: 'whitespace-nowrap' },
    { key: 'batch', header: 'Batch', sort: r => r.batchId, render: r => r.batchId, className: 'whitespace-nowrap' },
    {
      key: 'topic', header: 'Topic', sort: r => r.topic.toLowerCase(),
      render: r => (<div className="max-w-xs"><p className="truncate font-medium">{r.topic}</p><p className="truncate text-xs text-muted">{r.module}</p></div>),
    },
    { key: 'trainer', header: 'Trainer', sort: r => trainerName(r.trainerId), render: r => trainerName(r.trainerId) },
    {
      key: 'attendance', header: 'Attendance', sort: r => r.percent ?? -1,
      render: r => (r.marked ? `${r.present}/${r.marked} present` : <span className="text-muted">Not marked</span>),
    },
    { key: 'avg', header: 'Avg rating', sort: r => r.avg ?? -1, render: r => (r.avg === null ? '—' : `${r.avg} / 5`) },
    {
      key: 'task', header: 'Task status', sort: r => r.taskStatus,
      render: r => (r.taskStatus ? <Badge tone={taskTone[r.taskStatus]}>{r.taskStatus}</Badge> : <span className="text-muted">No task</span>),
    },
    {
      key: 'actions', header: 'Actions',
      render: r => (
        <div className="flex gap-0.5">
          <Link to={`/class-reports/${r.id}`} aria-label={`View report ${r.topic}`} title="View" className={linkBtn}><Eye className="h-4 w-4" /></Link>
          <Link to={`/class-reports/${r.id}/edit`} aria-label={`Edit report ${r.topic}`} title="Edit" className={linkBtn}><Pencil className="h-4 w-4" /></Link>
          <button aria-label={`Delete report ${r.topic}`} title="Delete" onClick={() => setDeleting(r)} className={linkBtn}><Trash2 className="h-4 w-4 text-rose-600" /></button>
        </div>
      ),
    },
  ]

  if (error) return <EmptyState title="Class reports could not load" hint={error} />

  return (
    <>
      <PageHeader
        title="Class reports"
        subtitle="What was taught, who attended and how the class went."
        actions={
          <Link to="/class-reports/new" className="inline-flex items-center gap-2 rounded-lg bg-brand px-3.5 py-2 text-sm font-medium text-white hover:bg-brand-dark">
            <Plus className="h-4 w-4" /> New report
          </Link>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total reports" value={reports.length} />
        <Stat label="Attendance in reported classes" value={totalMarked ? `${Math.round((totalPresent / totalMarked) * 100)}%` : '—'} />
        <Stat label="Average rating" value={overall === null ? '—' : `${overall} / 5`} hint="Across all rated students" />
        <Stat label="Awaiting a report" value={awaiting.length} hint="Classes with attendance but no report" />
      </div>

      {awaiting.length > 0 && (
        <div className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          <p className="mb-1 font-medium">Classes waiting for a report</p>
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            {awaiting.slice(0, 5).map(k => {
              const [batch, date] = k.split('|')
              return (
                <li key={k}>
                  {batch} · {fmtDate(date)}{' '}
                  <Link to={`/class-reports/new?batch=${batch}&date=${date}`} className="font-medium underline">Write report</Link>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchBox value={f.q} onChange={set('q')} placeholder="Search topic, module or trainer" />
        <FilterSelect label="All batches" value={f.batch} onChange={set('batch')} options={batches.map(b => b.id)} />
        <FilterSelect label="All trainers" value={f.trainer} onChange={set('trainer')} options={employees.filter(e => e.type === 'Trainer').map(e => ({ value: e.id, label: e.name }))} />
        <FilterSelect label="All topics" value={f.topic} onChange={set('topic')} options={[...new Set(reports.map(r => r.topic))].sort()} />
        <label className="flex items-center gap-1.5 text-sm text-muted">
          From <input type="date" value={f.from} max={f.to || undefined} onChange={e => set('from')(e.target.value)} className={`${inputCls} !mt-0 w-auto`} />
        </label>
        <label className="flex items-center gap-1.5 text-sm text-muted">
          To <input type="date" value={f.to} min={f.from || undefined} onChange={e => set('to')(e.target.value)} className={`${inputCls} !mt-0 w-auto`} />
        </label>
        {Object.values(f).some(Boolean) && <Button variant="ghost" onClick={() => setF(EMPTY)}>Clear filters</Button>}
      </div>

      <DataTable rows={rows} columns={columns} loading={loading} emptyTitle="No class reports match" emptyHint="Write a report after a class, or change the filters." />

      <ConfirmDialog
        open={!!deleting}
        message={`Delete the report "${deleting?.topic ?? ''}"? The attendance marked for that class stays in Attendance.`}
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />
    </>
  )
}