import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Pencil } from 'lucide-react'
import { allocationService } from '../../services/allocationService'
import { attendanceService } from '../../services/attendanceService'
import { batchService } from '../../services/batchService'
import { employeeService } from '../../services/employeeService'
import { feeService } from '../../services/feeService'
import { studentService } from '../../services/studentService'
import { walkinService } from '../../services/walkinService'
import { useLoad } from '../../hooks/useLoad'
import { Badge, Card, EmptyState, Spinner } from '../../components/common/ui'
import { attendanceSummary, classCounts, feeStatus, feeTotals, scheduleProgress } from '../../utils/derive'
import { feeTone, studentTone } from '../../utils/constants'
import { fmtDate, inr } from '../../utils/format'
import { classReportService } from '../../services/classReportService'
import { taskService } from '../../services/taskService'
import { isTaskOverdue } from '../../utils/derive'
import { priorityTone, taskStatusTone } from '../../utils/constants'
import { assessmentService } from '../../services/assessmentService'
import { fmtScore, overallScore, scoreLabel } from '../../utils/derive'

const load = () =>
  Promise.all([
    studentService.getAll(),
    batchService.getAll(),
    employeeService.getAll(),
    feeService.getAll(),
    attendanceService.getAll(),
    allocationService.getAll(),
    walkinService.getAll(),
    classReportService.getAll(),
    taskService.getAll(),
    assessmentService.getAll(),
  ])
type Data = Awaited<ReturnType<typeof load>>

type TabKey = 'overview' | 'attendance' | 'reports' | 'tasks' | 'performance' | 'fees' | 'timeline'
const TABS: [TabKey, string][] = [
  ['overview', 'Overview'], ['attendance', 'Attendance'], ['reports', 'Class reports'], ['tasks', 'Tasks'],
  ['performance', 'Performance'], ['fees', 'Fees'], ['timeline', 'Timeline'],
]

function Stat({ label, value, hint, children }: { label: string; value: ReactNode; hint?: string; children?: ReactNode }) {
  return (
    <Card className="!p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
      {children}
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
    </Card>
  )
}

function Details({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
      {items.map(([k, v]) => (
        <div key={k}>
          <dt className="text-muted">{k}</dt>
          <dd className="break-words font-medium">{v || '—'}</dd>
        </div>
      ))}
    </dl>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <h2 className="mb-3 text-sm font-semibold">{title}</h2>
      {children}
    </Card>
  )
}

interface TimelineEvent {
  date: string
  title: string
  detail?: string
  dot: string
}

export default function StudentProfile() {
  const { id } = useParams()
  const { data, loading, error } = useLoad<Data | null>(load, null)
  const [tab, setTab] = useState<TabKey>('overview')

  if (loading) return <Spinner />
  if (error || !data) return <EmptyState title="The profile could not load" hint={error} />

  const [students, batches, employees, fees, attendance, allocations, walkins, reports, tasks, assessments] = data
  const student = students.find(s => s.id === id)
  if (!student) {
    return (
      <EmptyState
        title="Student not found"
        hint={`No student has the ID ${id}.`}
        action={<Link to="/students" className="text-sm text-brand hover:underline">Back to students</Link>}
      />
    )
  }

  const batch = batches.find(b => b.id === student.batchId)
  const empName = (eid: string) => employees.find(e => e.id === eid)?.name ?? eid
  const trainer = batch ? empName(batch.trainerId) : '—'
  const fee = fees.find(f => f.studentId === student.id)
  const totals = fee ? feeTotals(fee) : null
  const status = feeStatus(fee)
  const myAttendance = attendance.filter(a => a.studentId === student.id).sort((a, b) => b.date.localeCompare(a.date))
  const att = attendanceSummary(myAttendance)
  const progress = scheduleProgress(batch)
  const classes = classCounts(batch, student.joiningDate)
  const walkIn = walkins.find(w => w.id === student.walkInId)
  const batchReports = reports.filter(r => r.batchId === student.batchId && r.date >= student.joiningDate).sort((a, b) => b.date.localeCompare(a.date))
  const myTasks = tasks.filter(t => t.studentId === student.id).sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  const tasksDone = myTasks.filter(t => t.status === 'Completed').length
  const myAssessments = assessments.filter(a => a.studentId === student.id).sort((a, b) => b.date.localeCompare(a.date))
  const latestAssessment = myAssessments[0]
  const latestOverall = latestAssessment ? overallScore(latestAssessment) : null
  // Everyone currently supporting this student: lead trainer, counsellor, and active allocations (to the student or their batch)
  const team: { name: string; role: string }[] = []
  if (batch) team.push({ name: trainer, role: 'Lead trainer' })
  team.push({ name: student.counsellor, role: 'Assigned counsellor' })
  allocations
    .filter(a => a.status === 'Active' && ((a.targetType === 'Student' && a.targetId === student.id) || (a.targetType === 'Batch' && a.targetId === student.batchId)))
    .forEach(a => team.push({ name: empName(a.employeeId), role: `${a.role} (${a.targetType === 'Student' ? 'for this student' : 'for the batch'})` }))

  const events: TimelineEvent[] = []
  if (walkIn) events.push({ date: walkIn.enquiryDate, title: 'Enquiry received', detail: `${walkIn.source} · counsellor ${walkIn.counsellor}`, dot: 'bg-sky-500' })
  events.push({ date: student.joiningDate, title: 'Registered and joined', detail: `${student.course} · batch ${student.batchId} · ${student.mode}`, dot: 'bg-brand' })
  fee?.payments.forEach(p => events.push({ date: p.date, title: `Payment of ${inr(p.amount)}`, detail: `${p.mode}${p.remarks ? ` · ${p.remarks}` : ''}`, dot: 'bg-emerald-500' }))
  allocations
    .filter(a => a.targetType === 'Student' && a.targetId === student.id)
    .forEach(a => events.push({ date: a.startDate, title: `${empName(a.employeeId)} assigned: ${a.role}`, detail: a.remarks, dot: 'bg-amber-500' }))
  myAttendance.forEach(a => events.push({ date: a.date, title: `Marked ${a.status}`, detail: `Batch ${a.batchId}`, dot: a.status === 'Present' ? 'bg-teal' : 'bg-rose-500' }))
  events.sort((a, b) => b.date.localeCompare(a.date))

  const quickLinks: [string, string][] = [
    [`/registration?edit=${student.id}`, 'Edit registration'], [`/fees?student=${student.id}`, 'Fees'], ['/batches', 'Batches'],
    ['/attendance', 'Attendance'], ['/class-reports', 'Class reports'], ['/tasks', 'Tasks'], ['/performance', 'Performance'],
  ]

  return (
    <>
      <Link to="/students" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Students
      </Link>

      <Card className="mb-5">
        <div className="flex flex-wrap items-start gap-4">
          {student.photo ? (
            <img src={student.photo} alt={`${student.name}`} className="h-20 w-20 rounded-full border border-slate-200 object-cover" />
          ) : (
            <span className="grid h-20 w-20 shrink-0 place-items-center rounded-full bg-brand-soft text-2xl font-semibold text-brand">{student.name[0]}</span>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-semibold">{student.name}</h1>
            <p className="text-sm text-muted">{student.id}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Badge tone={studentTone[student.status]}>{student.status}</Badge>
              <Badge tone="brand">{student.course}</Badge>
              <Badge>{student.batchId}</Badge>
              <Badge>{student.mode}</Badge>
            </div>
            <p className="mt-3 text-sm text-muted">{student.mobile} · {student.email}</p>
          </div>
          <Link to={`/registration?edit=${student.id}`} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium hover:bg-slate-50">
            <Pencil className="h-4 w-4" /> Edit
          </Link>
        </div>
        <nav aria-label="Related modules" className="mt-4 flex flex-wrap gap-2 border-t border-slate-200 pt-4">
          {quickLinks.map(([to, label]) => (
            <Link key={label} to={to} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-muted hover:bg-brand-soft hover:text-brand">{label}</Link>
          ))}
        </nav>
      </Card>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Course progress" value={`${progress}%`} hint="Share of the batch schedule that has passed">
          <div className="mt-2 h-1.5 rounded-full bg-slate-200"><div className="h-1.5 rounded-full bg-teal" style={{ width: `${progress}%` }} /></div>
        </Stat>
        <Stat label="Attendance" value={att.percent === null ? '—' : `${att.percent}%`} hint={att.total ? `${att.present} present of ${att.total} marked` : 'No classes marked yet'} />
        <Stat label="Classes completed" value={classes.completed} hint="Scheduled classes since joining" />
        <Stat label="Classes pending" value={classes.pending} hint="Scheduled until the batch ends" />
        <Stat label="Fees paid" value={totals ? inr(totals.paid) : '—'} hint={fee ? undefined : 'No fee record'} />
        <Stat label="Fees pending" value={totals ? inr(totals.pending) : '—'} hint={fee ? undefined : 'No fee record'} />
        <Stat label="Task completion" value={myTasks.length ? `${Math.round((tasksDone / myTasks.length) * 100)}%` : '—'} hint={myTasks.length ? `${tasksDone} of ${myTasks.length} completed` : 'No tasks assigned yet'} />
        <Stat label="Performance" value={latestOverall === null ? '—' : `${fmtScore(latestOverall)} / 5`} hint={latestAssessment ? `${scoreLabel(latestOverall)} · assessed ${fmtDate(latestAssessment.date)}` : 'No assessment yet'} />
      </div>

      <div role="tablist" className="mb-4 flex overflow-x-auto border-b border-slate-200">
        {TABS.map(([k, label]) => (
          <button
            key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`-mb-px shrink-0 border-b-2 px-4 py-2 text-sm font-medium ${tab === k ? 'border-brand text-brand' : 'border-transparent text-muted hover:text-ink'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-4">
          <Section title="Registration details">
            <Details
              items={[
                ['Date of birth', fmtDate(student.dob)], ['Gender', student.gender], ['Qualification', student.qualification],
                ['Joining date', fmtDate(student.joiningDate)], ['Mode', student.mode], ['Counsellor', student.counsellor],
                ['Address', student.address],
                ['Enquiry', walkIn ? <Link to="/walk-ins" className="text-brand hover:underline">{walkIn.id} · {walkIn.source}</Link> : 'Direct registration'],
              ]}
            />
          </Section>
          <Section title="Course details">
            <Details
              items={[
                ['Course', student.course], ['Duration', student.duration],
                ['Final fee', totals ? inr(totals.finalFee) : '—'],
                ['Fee status', <Badge key="fs" tone={feeTone[status]}>{status}</Badge>],
              ]}
            />
          </Section>
          <Section title="Batch details">
            {batch ? (
              <Details
                items={[
                  ['Batch', `${batch.name} (${batch.id})`], ['Trainer', trainer], ['Status', batch.status],
                  ['Days', batch.days.join(', ')], ['Timing', batch.timing], ['Seats', `${batch.capacity} total`],
                  ['Starts', fmtDate(batch.startDate)], ['Ends', fmtDate(batch.endDate)],
                ]}
              />
            ) : (
              <p className="text-sm text-muted">The batch {student.batchId} no longer exists.</p>
            )}
          </Section>
          <Section title="Assigned team">
            <ul className="divide-y divide-slate-100 text-sm">
              {team.map((t, i) => (
                <li key={`${t.name}-${i}`} className="flex justify-between gap-3 py-2">
                  <span className="font-medium">{t.name}</span>
                  <span className="text-right text-muted">{t.role}</span>
                </li>
              ))}
            </ul>
          </Section>
        </div>
      )}

      {tab === 'attendance' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Present" value={att.present} />
            <Stat label="Absent" value={att.absent} />
            <Stat label="Leave" value={att.leave} />
            <Stat label="Attendance" value={att.percent === null ? '—' : `${att.percent}%`} hint="Present ÷ classes marked" />
          </div>
          <Section title="Attendance records">
            {myAttendance.length ? (
              <ul className="divide-y divide-slate-100 text-sm">
                {myAttendance.map(a => (
                  <li key={a.id} className="flex items-center justify-between py-2.5">
                    <span>{fmtDate(a.date)} <span className="text-muted">· {a.batchId}</span></span>
                    <Badge tone={a.status === 'Present' ? 'success' : a.status === 'Absent' ? 'danger' : 'warning'}>{a.status}</Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="No attendance marked yet" hint="Records appear here once this student's classes are marked." />
            )}
            <p className="mt-3 text-xs text-muted">Attendance % counts only classes that have been marked. A leave counts as not present.</p>
          </Section>
        </div>
      )}

      {tab === 'reports' && (
        <Section title={`Class reports since joining · ${batchReports.length}`}>
          {batchReports.length ? (
            <ul className="divide-y divide-slate-100 text-sm">
              {batchReports.map(r => {
                const rating = r.performance.find(p => p.studentId === student.id)?.rating
                const mark = attendance.find(a => a.studentId === student.id && a.batchId === r.batchId && a.date === r.date)?.status
                return (
                  <li key={r.id} className="flex items-center justify-between gap-3 py-3">
                    <Link to={`/class-reports/${r.id}`} className="min-w-0 hover:underline">
                      <p className="truncate font-medium">{r.topic}</p>
                      <p className="text-xs text-muted">{fmtDate(r.date)} · {r.module}</p>
                    </Link>
                    <div className="flex shrink-0 items-center gap-2">
                      {mark && <Badge tone={mark === 'Present' ? 'success' : mark === 'Absent' ? 'danger' : 'warning'}>{mark}</Badge>}
                      {rating && <Badge tone="brand">{rating}/5</Badge>}
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : (
            <EmptyState title="No class reports yet" hint="Reports for this student's batch appear here after each class." />
          )}
        </Section>
      )}
      {tab === 'tasks' && (
        <Section title={`Tasks · ${tasksDone} of ${myTasks.length} completed`}>
          {myTasks.length ? (
            <ul className="divide-y divide-slate-100 text-sm">
              {myTasks.map(t => (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{t.title}</p>
                    <p className="text-xs text-muted">Due {fmtDate(t.dueDate)}{t.trainerRemarks ? ` · ${t.trainerRemarks}` : ''}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {isTaskOverdue(t) && <Badge tone="danger">Overdue</Badge>}
                    <Badge tone={priorityTone[t.priority]}>{t.priority}</Badge>
                    <Badge tone={taskStatusTone[t.status]}>{t.status}</Badge>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No tasks yet" hint="Tasks assigned to this student appear here." />
          )}
          <Link to="/tasks" className="mt-3 inline-block text-sm text-brand hover:underline">Manage tasks</Link>
        </Section>
      )}
      {tab === 'performance' && (
        <Section title={`Assessments · ${myAssessments.length}`}>
          {myAssessments.length ? (
            <ul className="divide-y divide-slate-100 text-sm">
              {myAssessments.map(a => {
                const o = overallScore(a)
                return (
                  <li key={a.id} className="py-3">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-medium">{fmtDate(a.date)}</span>
                      <Badge tone="brand">Overall {fmtScore(o)} · {scoreLabel(o)}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      Technical {a.technical} · Practical {a.practical} · Communication {a.communication} · Behaviour {a.behaviour}
                    </p>
                    {a.remarks && <p className="mt-1 text-xs text-muted">“{a.remarks}”</p>}
                  </li>
                )
              })}
            </ul>
          ) : (
            <EmptyState title="No assessments yet" hint="Trainer assessments appear here once recorded." />
          )}
          <Link to={`/performance?student=${student.id}`} className="mt-3 inline-block text-sm text-brand hover:underline">Open full performance view</Link>
        </Section>
      )}

      {tab === 'fees' && (
        <div className="space-y-4">
          {fee && totals ? (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Stat label="Course fee" value={inr(fee.courseFee)} />
                <Stat label="Discount" value={inr(fee.discount)} />
                <Stat label="Final fee" value={inr(totals.finalFee)} />
                <Stat label="Pending" value={inr(totals.pending)} hint={totals.pending > 0 && fee.nextPaymentDate ? `Next payment ${fmtDate(fee.nextPaymentDate)}` : undefined} />
              </div>
              <Section title={`Payments · ${inr(totals.paid)} paid`}>
                {fee.payments.length ? (
                  <ul className="divide-y divide-slate-100 text-sm">
                    {[...fee.payments].sort((a, b) => b.date.localeCompare(a.date)).map((p, i) => (
                      <li key={`${p.date}-${i}`} className="flex justify-between gap-3 py-2.5">
                        <div>
                          <p className="font-medium">{inr(p.amount)} <span className="font-normal text-muted">· {p.mode}</span></p>
                          {p.remarks && <p className="text-xs text-muted">{p.remarks}</p>}
                        </div>
                        <span className="text-xs text-muted">{fmtDate(p.date)}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState title="No payments yet" />
                )}
                <Link to={`/fees?student=${student.id}`} className="mt-3 inline-block text-sm text-brand hover:underline">Manage in Admission & Fees</Link>
              </Section>
            </>
          ) : (
            <Card>
              <EmptyState title="No fee record" hint="Create one in Admission & Fees to start tracking payments." action={<Link to="/fees" className="text-sm text-brand hover:underline">Go to Admission & Fees</Link>} />
            </Card>
          )}
        </div>
      )}

      {tab === 'timeline' && (
        <Section title="Student timeline">
          <ol className="space-y-4 border-l border-slate-200 pl-5">
            {events.map((e, i) => (
              <li key={`${e.date}-${i}`} className="relative">
                <span className={`absolute -left-[1.6rem] top-1.5 h-2.5 w-2.5 rounded-full ${e.dot}`} />
                <p className="text-sm font-medium">{e.title}</p>
                {e.detail && <p className="text-xs text-muted">{e.detail}</p>}
                <p className="text-xs text-muted">{fmtDate(e.date)}</p>
              </li>
            ))}
          </ol>
        </Section>
      )}
    </>
  )
}