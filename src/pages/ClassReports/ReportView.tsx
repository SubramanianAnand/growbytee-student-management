import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Pencil, Trash2 } from 'lucide-react'
import { attendanceService } from '../../services/attendanceService'
import { batchService } from '../../services/batchService'
import { classReportService } from '../../services/classReportService'
import { employeeService } from '../../services/employeeService'
import { studentService } from '../../services/studentService'
import { useLoad } from '../../hooks/useLoad'
import { useToast } from '../../components/common/Toast'
import { Badge, Button, Card, ConfirmDialog, EmptyState, Spinner } from '../../components/common/ui'
import { RATING_LABELS } from '../../utils/constants'
import { attendanceSummary, averageRating } from '../../utils/derive'
import { fmtDate } from '../../utils/format'

const load = () =>
  Promise.all([classReportService.getAll(), batchService.getAll(), employeeService.getAll(), studentService.getAll(), attendanceService.getAll()])
type Data = Awaited<ReturnType<typeof load>>

const taskTone = { 'Not Started': 'neutral', 'In Progress': 'info', Submitted: 'warning', Completed: 'success' } as const

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <h2 className="mb-2 text-sm font-semibold">{title}</h2>
      {children}
    </Card>
  )
}

const Stat = ({ label, value }: { label: string; value: ReactNode }) => (
  <Card className="!p-4">
    <p className="text-sm text-muted">{label}</p>
    <p className="mt-1 text-2xl font-semibold">{value}</p>
  </Card>
)

export default function ReportView() {
  const { id } = useParams()
  const nav = useNavigate()
  const toast = useToast()
  const { data, loading, error } = useLoad<Data | null>(load, null)
  const [confirming, setConfirming] = useState(false)

  if (loading) return <Spinner />
  if (error || !data) return <EmptyState title="The report could not load" hint={error} />
  const [reports, batches, employees, students, attendance] = data

  const report = reports.find(r => r.id === id)
  if (!report) {
    return <EmptyState title="Report not found" hint={`No report has the ID ${id}.`} action={<Link to="/class-reports" className="text-sm text-brand hover:underline">Back to class reports</Link>} />
  }

  const batch = batches.find(b => b.id === report.batchId)
  const trainer = employees.find(e => e.id === report.trainerId)?.name ?? report.trainerId
  const studentById = new Map(students.map(s => [s.id, s]))
  const records = attendance.filter(a => a.batchId === report.batchId && a.date === report.date)
  const att = attendanceSummary(records)
  const ratingOf = (sid: string) => report.performance.find(p => p.studentId === sid)?.rating
  const avg = averageRating(report.performance)

  const remove = async () => {
    try {
      await classReportService.delete(report.id)
      toast('Class report deleted')
      nav('/class-reports')
    } catch {
      toast('Could not delete the report. Try again.', false)
    }
  }

  return (
    <>
      <Link to="/class-reports" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Class reports
      </Link>

      <Card className="mb-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm text-muted">{report.id} · {fmtDate(report.date)}</p>
            <h1 className="text-xl font-semibold">{report.topic}</h1>
            <p className="text-sm text-muted">{report.module}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Badge tone="brand">{batch?.name ?? report.batchId}</Badge>
              <Badge>Trainer: {trainer}</Badge>
            </div>
          </div>
          <div className="flex gap-2">
            <Link to={`/class-reports/${report.id}/edit`} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium hover:bg-slate-50">
              <Pencil className="h-4 w-4" /> Edit
            </Link>
            <Button variant="secondary" onClick={() => setConfirming(true)}><Trash2 className="h-4 w-4 text-rose-600" /> Delete</Button>
          </div>
        </div>
      </Card>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Present" value={att.present} />
        <Stat label="Absent" value={att.absent} />
        <Stat label="Leave" value={att.leave} />
        <Stat label="Average rating" value={avg === null ? '—' : `${avg} / 5`} />
      </div>

      <div className="space-y-4">
        <Section title="What was covered">
          <p className="whitespace-pre-line text-sm">{report.description}</p>
        </Section>

        <Section title="Tasks given">
          {report.tasksGiven ? (
            <div className="flex flex-wrap items-start justify-between gap-3">
              <p className="whitespace-pre-line text-sm">{report.tasksGiven}</p>
              {report.taskStatus && <Badge tone={taskTone[report.taskStatus]}>{report.taskStatus}</Badge>}
            </div>
          ) : (
            <p className="text-sm text-muted">No tasks were given in this class.</p>
          )}
        </Section>

        <Section title="Student attendance and performance">
          {records.length === 0 ? (
            <p className="text-sm text-muted">No attendance is marked for this class.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {records.map(r => {
                const s = studentById.get(r.studentId)
                const rating = ratingOf(r.studentId)
                return (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
                    <Link to={`/students/${r.studentId}`} className="min-w-0 hover:underline">
                      <p className="truncate font-medium">{s?.name ?? r.studentId}</p>
                      <p className="text-xs text-muted">{r.studentId}</p>
                    </Link>
                    <div className="flex items-center gap-3">
                      <Badge tone={r.status === 'Present' ? 'success' : r.status === 'Absent' ? 'danger' : 'warning'}>{r.status}</Badge>
                      <span className="w-40 text-right text-xs">
                        {rating ? <><b>{rating}/5</b> <span className="text-muted">{RATING_LABELS[rating]}</span></> : <span className="text-muted">Not rated</span>}
                      </span>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </Section>

        <div className="grid gap-4 md:grid-cols-2">
          <Section title="Remarks">
            <p className="whitespace-pre-line text-sm">{report.remarks || <span className="text-muted">No remarks.</span>}</p>
          </Section>
          <Section title="Next class plan">
            <p className="whitespace-pre-line text-sm">{report.nextClassPlan}</p>
          </Section>
        </div>
      </div>

      <ConfirmDialog
        open={confirming}
        message={`Delete the report "${report.topic}"? The attendance marked for this class stays in Attendance.`}
        onConfirm={remove}
        onCancel={() => setConfirming(false)}
      />
    </>
  )
}