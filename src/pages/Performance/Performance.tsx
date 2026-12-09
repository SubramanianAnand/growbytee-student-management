import { useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Line, LineChart, PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react'
import { assessmentService } from '../../services/assessmentService'
import { attendanceService } from '../../services/attendanceService'
import { batchService } from '../../services/batchService'
import { classReportService } from '../../services/classReportService'
import { employeeService } from '../../services/employeeService'
import { studentService } from '../../services/studentService'
import { taskService } from '../../services/taskService'
import { useLoad } from '../../hooks/useLoad'
import { useToast } from '../../components/common/Toast'
import { Badge, Button, Card, ConfirmDialog, EmptyState, Modal, PageHeader } from '../../components/common/ui'
import { DataTable, type Column } from '../../components/common/DataTable'
import { FilterSelect, SearchBox, inputCls } from '../../components/common/Field'
import { RATING_LABELS } from '../../utils/constants'
import { attendanceSummary, averageRating, fmtScore, overallScore, pctToScore, scoreLabel, taskCompletionPercent } from '../../utils/derive'
import { fmtDate } from '../../utils/format'
import type { Batch, Employee, Student } from '../../types'
import type { AttendanceRecord, Assessment, ClassReport, Task } from '../../types/records'
import AssessmentForm, { type AssessmentValues } from './AssessmentForm'

type Data = [Assessment[], Student[], Batch[], Employee[], AttendanceRecord[], Task[], ClassReport[]]
const load = () =>
  Promise.all([
    assessmentService.getAll(), studentService.getAll(), batchService.getAll(), employeeService.getAll(),
    attendanceService.getAll(), taskService.getAll(), classReportService.getAll(),
  ])

type Tone = 'success' | 'info' | 'warning' | 'danger' | 'neutral'
const scoreTone = (s: number | null): Tone => (s === null ? 'neutral' : s >= 4 ? 'success' : s >= 3 ? 'info' : s >= 2 ? 'warning' : 'danger')
const LEVELS = [...[5, 4, 3, 2, 1].map(n => RATING_LABELS[n]), 'Not assessed']

interface Row { id: string; student: Student; latest?: Assessment; overall: number | null; delta: number | null; count: number }

const Stat = ({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) => (
  <Card className="!p-4">
    <p className="text-sm text-muted">{label}</p>
    <p className="mt-1 text-2xl font-semibold">{value}</p>
    {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
  </Card>
)

const avg = (vals: (number | null)[]) => {
  const v = vals.filter((x): x is number => x !== null)
  return v.length ? Math.round((v.reduce((s, x) => s + x, 0) / v.length) * 10) / 10 : 0
}

const scoresOf = (a: Assessment) => [
  { param: 'Technical', score: a.technical }, { param: 'Practical', score: a.practical },
  { param: 'Communication', score: a.communication }, { param: 'Behaviour', score: a.behaviour },
  { param: 'Attendance', score: pctToScore(a.attendancePct) }, { param: 'Tasks', score: pctToScore(a.taskPct) },
]

export default function Performance() {
  const toast = useToast()
  const [params] = useSearchParams()
  const { data, loading, error, reload } = useLoad<Data>(load, [[], [], [], [], [], [], []])
  const [assessments, students, batches, employees, attendance, tasks, reports] = data

  const [tab, setTab] = useState<'overview' | 'student'>(params.get('student') ? 'student' : 'overview')
  const [sid, setSid] = useState(params.get('student') ?? '')
  const [ov, setOv] = useState({ q: '', batch: '', level: '' })
  const [editing, setEditing] = useState<Assessment | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Assessment | null>(null)

  const trainers = employees.filter(e => e.type === 'Trainer' && e.status === 'Active')
  const batchById = new Map(batches.map(b => [b.id, b]))

  // Assessments per student, newest first
  const byStudent = new Map<string, Assessment[]>()
  ;[...assessments].sort((a, b) => b.date.localeCompare(a.date)).forEach(a => byStudent.set(a.studentId, [...(byStudent.get(a.studentId) ?? []), a]))

  const rows: Row[] = students.map(s => {
    const mine = byStudent.get(s.id) ?? []
    const o = mine[0] ? overallScore(mine[0]) : null
    const po = mine[1] ? overallScore(mine[1]) : null
    return { id: s.id, student: s, latest: mine[0], overall: o, delta: o !== null && po !== null ? Math.round((o - po) * 10) / 10 : null, count: mine.length }
  })

  const q = ov.q.trim().toLowerCase()
  const shown = rows.filter(
    r =>
      (!q || r.student.name.toLowerCase().includes(q) || r.student.id.toLowerCase().includes(q)) &&
      (!ov.batch || r.student.batchId === ov.batch) &&
      (!ov.level || (r.overall === null ? 'Not assessed' : scoreLabel(r.overall)) === ov.level),
  )

  // Batch chart: average of each student's latest assessment (within the batch filter)
  const scope = rows.filter(r => !ov.batch || r.student.batchId === ov.batch).map(r => r.latest).filter((a): a is Assessment => !!a)
  const batchChart = [
    ...['technical', 'practical', 'communication', 'behaviour'].map((k, i) => ({ param: ['Technical', 'Practical', 'Communication', 'Behaviour'][i], score: avg(scope.map(a => a[k as 'technical'])) })),
    { param: 'Attendance', score: avg(scope.map(a => pctToScore(a.attendancePct))) },
    { param: 'Tasks', score: avg(scope.map(a => pctToScore(a.taskPct))) },
    { param: 'Overall', score: avg(scope.map(a => overallScore(a))) },
  ]

  const student = students.find(s => s.id === sid)
  const mine = student ? (byStudent.get(student.id) ?? []) : []
  const latest = mine[0]
  const latestOverall = latest ? overallScore(latest) : null
  const studentRow = rows.find(r => r.id === sid)
  const classRatings = reports.flatMap(r => r.performance.filter(p => p.studentId === sid))

  // Live attendance and task figures, used only for NEW assessments (stored on the assessment as a snapshot)
  const live = {
    attendancePct: attendanceSummary(attendance.filter(a => a.studentId === sid)).percent,
    taskPct: taskCompletionPercent(tasks.filter(t => t.studentId === sid)),
  }
  const editingExisting = editing && editing !== 'new' ? editing : null

  const openStudent = (id: string, assess = false) => {
    setSid(id)
    setTab('student')
    if (assess) setEditing('new')
  }

  const save = async (v: AssessmentValues) => {
    if (!student) return
    const snap = editingExisting ? { attendancePct: editingExisting.attendancePct, taskPct: editingExisting.taskPct } : live
    const record = { ...v, studentId: student.id, batchId: student.batchId, ...snap }
    try {
      if (editingExisting) await assessmentService.update(editingExisting.id, record)
      else await assessmentService.create(record)
      toast(editingExisting ? 'Assessment updated' : 'Assessment saved')
      setEditing(null)
      await reload()
    } catch {
      toast('Could not save the assessment. Try again.', false)
    }
  }

  const remove = async () => {
    if (!deleting) return
    try {
      await assessmentService.delete(deleting.id)
      toast('Assessment deleted')
      setDeleting(null)
      await reload()
    } catch {
      toast('Could not delete the assessment. Try again.', false)
    }
  }

  const sc = (n: number | null | undefined) => (n === null || n === undefined ? '—' : fmtScore(n))
  const columns: Column<Row>[] = [
    { key: 'student', header: 'Student', sort: r => r.student.name.toLowerCase(), render: r => (<div><p className="font-medium">{r.student.name}</p><p className="text-xs text-muted">{r.student.id}</p></div>) },
    { key: 'batch', header: 'Batch', sort: r => r.student.batchId, render: r => r.student.batchId },
    { key: 'date', header: 'Last assessed', sort: r => r.latest?.date ?? '', render: r => (r.latest ? fmtDate(r.latest.date) : <span className="text-muted">Never</span>), className: 'whitespace-nowrap' },
    { key: 'tech', header: 'Technical', sort: r => r.latest?.technical ?? -1, render: r => sc(r.latest?.technical) },
    { key: 'prac', header: 'Practical', sort: r => r.latest?.practical ?? -1, render: r => sc(r.latest?.practical) },
    { key: 'comm', header: 'Comm.', sort: r => r.latest?.communication ?? -1, render: r => sc(r.latest?.communication) },
    { key: 'beh', header: 'Behaviour', sort: r => r.latest?.behaviour ?? -1, render: r => sc(r.latest?.behaviour) },
    { key: 'att', header: 'Attendance', sort: r => pctToScore(r.latest?.attendancePct ?? null) ?? -1, render: r => sc(pctToScore(r.latest?.attendancePct ?? null)) },
    { key: 'task', header: 'Tasks', sort: r => pctToScore(r.latest?.taskPct ?? null) ?? -1, render: r => sc(pctToScore(r.latest?.taskPct ?? null)) },
    {
      key: 'overall', header: 'Overall', sort: r => r.overall ?? -1,
      render: r => (r.overall === null ? <Badge>Not assessed</Badge> : <Badge tone={scoreTone(r.overall)}>{fmtScore(r.overall)} · {scoreLabel(r.overall)}</Badge>),
    },
    {
      key: 'trend', header: 'Trend', sort: r => r.delta ?? 0,
      render: r => (r.delta === null ? '—' : r.delta > 0 ? <span className="text-emerald-700">↑ +{r.delta.toFixed(1)}</span> : r.delta < 0 ? <span className="text-rose-600">↓ {r.delta.toFixed(1)}</span> : 'No change'),
    },
    {
      key: 'actions', header: 'Actions',
      render: r => (
        <div className="flex gap-0.5">
          <button aria-label={`View performance of ${r.student.name}`} title="View" onClick={() => openStudent(r.id)} className="rounded-md p-1.5 text-muted hover:bg-slate-100 hover:text-ink"><Eye className="h-4 w-4" /></button>
          <button aria-label={`Assess ${r.student.name}`} title="New assessment" onClick={() => openStudent(r.id, true)} className="rounded-md p-1.5 text-muted hover:bg-slate-100 hover:text-ink"><Plus className="h-4 w-4" /></button>
        </div>
      ),
    },
  ]

  if (error) return <EmptyState title="Performance could not load" hint={error} />

  const radar = latest ? scoresOf(latest).filter(d => d.score !== null) : []
  const line = [...mine].reverse().map(a => ({ date: fmtDate(a.date), overall: overallScore(a) }))

  return (
    <>
      <PageHeader title="Student performance" subtitle="Trainer assessments, calculated scores and progress over time." />

      <details className="mb-4 rounded-xl border border-slate-200 bg-white p-4 text-sm shadow-sm">
        <summary className="cursor-pointer font-medium">How scores are calculated</summary>
        <div className="mt-3 space-y-2 text-muted">
          <p><b className="text-ink">Rating scale (1 to 5):</b> {[1, 2, 3, 4, 5].map(n => `${n} ${RATING_LABELS[n]}`).join(' · ')}.</p>
          <p><b className="text-ink">Rated by the trainer:</b> Technical Knowledge, Practical Skills, Communication, Behaviour.</p>
          <p><b className="text-ink">Attendance:</b> attendance % ÷ 20 (80% becomes 4.0), from the classes marked when the assessment was made. <b className="text-ink">Task completion:</b> completed-task % ÷ 20.</p>
          <p><b className="text-ink">Overall performance:</b> the average of the available scores above, to one decimal. A score with no data yet (no classes marked, no tasks) is left out of the average. The overall label is the scale label for the nearest whole score.</p>
          <p>Attendance and task figures are saved with each assessment, so history shows what was true on that date.</p>
        </div>
      </details>

      <div role="tablist" className="mb-4 flex border-b border-slate-200">
        {([['overview', 'Batch overview'], ['student', 'Student assessment']] as const).map(([k, label]) => (
          <button
            key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${tab === k ? 'border-brand text-brand' : 'border-transparent text-muted hover:text-ink'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' ? (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            <SearchBox value={ov.q} onChange={v => setOv(s => ({ ...s, q: v }))} placeholder="Search student name or ID" />
            <FilterSelect label="All batches" value={ov.batch} onChange={v => setOv(s => ({ ...s, batch: v }))} options={batches.map(b => b.id)} />
            <FilterSelect label="Any level" value={ov.level} onChange={v => setOv(s => ({ ...s, level: v }))} options={LEVELS} />
            {Object.values(ov).some(Boolean) && <Button variant="ghost" onClick={() => setOv({ q: '', batch: '', level: '' })}>Clear filters</Button>}
          </div>

          <Card className="mb-4">
            <h2 className="mb-3 text-sm font-semibold">Average of latest assessments{ov.batch ? ` · ${batchById.get(ov.batch)?.name ?? ov.batch}` : ' · all batches'}</h2>
            {scope.length ? (
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={batchChart}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="param" tick={{ fontSize: 12 }} />
                    <YAxis domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="score" name="Average score" fill="#4F46E5" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <EmptyState title="No assessments to average" hint="Assess a student to see the batch picture." />
            )}
            <p className="mt-2 text-xs text-muted">Each student counts once, using their most recent assessment. Scores are out of 5.</p>
          </Card>

          <DataTable rows={shown} columns={columns} loading={loading} emptyTitle="No students match" />
        </>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-end gap-3">
            <label className="block min-w-[16rem] flex-1 text-sm font-medium">
              Student
              <select value={sid} onChange={e => setSid(e.target.value)} className={inputCls}>
                <option value="">Select a student</option>
                {students.map(s => (<option key={s.id} value={s.id}>{s.name} ({s.id})</option>))}
              </select>
            </label>
            {student && <Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> New assessment</Button>}
          </div>

          {!student ? (
            <Card><EmptyState title="Choose a student" hint="Their assessments, charts and history appear here." /></Card>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Stat label="Overall (latest)" value={latestOverall === null ? '—' : `${fmtScore(latestOverall)} / 5`} hint={latestOverall === null ? 'No assessment yet' : `${scoreLabel(latestOverall)} · ${fmtDate(latest!.date)}`} />
                <Stat label="Change" value={studentRow?.delta == null ? '—' : `${studentRow.delta > 0 ? '+' : ''}${studentRow.delta.toFixed(1)}`} hint="Latest overall minus the previous one" />
                <Stat label="Average class rating" value={classRatings.length ? `${averageRating(classRatings)} / 5` : '—'} hint={classRatings.length ? `From ${classRatings.length} class report(s), not part of the overall` : 'No class reports rate this student yet'} />
                <Stat label="Assessments" value={mine.length} />
              </div>

              {mine.length === 0 ? (
                <Card><EmptyState title="No assessments yet" hint="Use New assessment to record the first one." /></Card>
              ) : (
                <>
                  <div className="grid gap-4 lg:grid-cols-2">
                    <Card>
                      <h2 className="mb-3 text-sm font-semibold">Latest scores</h2>
                      <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                          <RadarChart data={radar} outerRadius="72%">
                            <PolarGrid />
                            <PolarAngleAxis dataKey="param" tick={{ fontSize: 12 }} />
                            <PolarRadiusAxis domain={[0, 5]} tickCount={6} tick={{ fontSize: 10 }} angle={90} />
                            <Radar dataKey="score" name="Score" stroke="#4F46E5" fill="#4F46E5" fillOpacity={0.25} />
                            <Tooltip />
                          </RadarChart>
                        </ResponsiveContainer>
                      </div>
                      <p className="text-xs text-muted">Parameters with no data yet are not plotted.</p>
                    </Card>
                    <Card>
                      <h2 className="mb-3 text-sm font-semibold">Overall performance over time</h2>
                      <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={line}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} />
                            <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                            <YAxis domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} tick={{ fontSize: 12 }} />
                            <Tooltip />
                            <Line type="monotone" dataKey="overall" name="Overall" stroke="#0D9488" strokeWidth={2} />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </Card>
                  </div>

                  <Card>
                    <h2 className="mb-3 text-sm font-semibold">Assessment history</h2>
                    <ul className="divide-y divide-slate-100">
                      {mine.map(a => {
                        const o = overallScore(a)
                        return (
                          <li key={a.id} className="py-4">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <p className="text-sm font-medium">{fmtDate(a.date)} <span className="font-normal text-muted">· {employees.find(e => e.id === a.trainerId)?.name ?? a.trainerId}</span></p>
                                <div className="mt-1"><Badge tone={scoreTone(o)}>Overall {fmtScore(o)} · {scoreLabel(o)}</Badge></div>
                              </div>
                              <div className="flex gap-1">
                                <button aria-label="Edit assessment" title="Edit" onClick={() => setEditing(a)} className="rounded-md p-1.5 text-muted hover:bg-slate-100 hover:text-ink"><Pencil className="h-4 w-4" /></button>
                                <button aria-label="Delete assessment" title="Delete" onClick={() => setDeleting(a)} className="rounded-md p-1.5 hover:bg-slate-100"><Trash2 className="h-4 w-4 text-rose-600" /></button>
                              </div>
                            </div>
                            <dl className="mt-3 grid grid-cols-3 gap-x-4 gap-y-2 text-sm sm:grid-cols-6">
                              {scoresOf(a).map(d => (
                                <div key={d.param}><dt className="text-xs text-muted">{d.param}</dt><dd className="font-medium">{sc(d.score)}</dd></div>
                              ))}
                            </dl>
                            {a.remarks && <p className="mt-2 text-sm text-muted">“{a.remarks}”</p>}
                          </li>
                        )
                      })}
                    </ul>
                  </Card>
                </>
              )}
            </div>
          )}
        </>
      )}

      <Modal open={editing !== null && !!student} title={editingExisting ? 'Edit assessment' : 'New assessment'} onClose={() => setEditing(null)}>
        {editing && student && (
          <AssessmentForm
            key={editingExisting?.id ?? `new-${student.id}`}
            student={student}
            assessment={editingExisting ?? undefined}
            trainers={trainers}
            defaultTrainerId={batchById.get(student.batchId)?.trainerId ?? ''}
            otherDates={mine.filter(a => a.id !== editingExisting?.id).map(a => a.date)}
            attendancePct={editingExisting ? editingExisting.attendancePct : live.attendancePct}
            taskPct={editingExisting ? editingExisting.taskPct : live.taskPct}
            onSave={save}
            onCancel={() => setEditing(null)}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        message={`Delete the assessment from ${deleting ? fmtDate(deleting.date) : ''}? This cannot be undone.`}
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />
    </>
  )
}