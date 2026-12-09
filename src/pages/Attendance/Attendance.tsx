import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Pencil } from 'lucide-react'
import { attendanceService } from '../../services/attendanceService'
import { batchService } from '../../services/batchService'
import { studentService } from '../../services/studentService'
import { useLoad } from '../../hooks/useLoad'
import { Badge, Button, Card, EmptyState, PageHeader } from '../../components/common/ui'
import { DataTable, type Column } from '../../components/common/DataTable'
import { FilterSelect, SearchBox, inputCls } from '../../components/common/Field'
import { attendanceSummary } from '../../utils/derive'
import { fmtDate, today } from '../../utils/format'
import type { Batch, Student } from '../../types'
import type { AttendanceRecord } from '../../types/records'
import MarkAttendance, { type Session } from './MarkAttendance'

const load = () => Promise.all([attendanceService.getAll(), studentService.getAll(), batchService.getAll()])

type TabKey = 'mark' | 'history' | 'students'
const TABS: [TabKey, string][] = [['mark', 'Mark attendance'], ['history', 'Attendance history'], ['students', 'Student attendance']]

interface SessionRow { id: string; batchId: string; date: string; present: number; absent: number; leave: number; total: number; percent: number | null }
interface StudentRow { id: string; student: Student; present: number; absent: number; leave: number; total: number; percent: number | null }

// Below 75% is highlighted: a common institute threshold, shown as a convention, not a rule
const pctTone = (p: number | null) => (p === null ? 'neutral' : p >= 75 ? 'success' : p >= 60 ? 'warning' : 'danger')
const PctBadge = ({ p }: { p: number | null }) => <Badge tone={pctTone(p)}>{p === null ? '—' : `${p}%`}</Badge>

function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <Card className="!p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
    </Card>
  )
}

export default function Attendance() {
  const { data, loading, error, reload } = useLoad<[AttendanceRecord[], Student[], Batch[]]>(load, [[], [], []])
  const [records, students, batches] = data
  const batchById = new Map(batches.map(b => [b.id, b]))

  const [tab, setTab] = useState<TabKey>('mark')
  const [session, setSession] = useState<Session>({ batchId: '', date: today() })
  const [hf, setHf] = useState({ batch: '', from: '', to: '', q: '' })
  const filtersOn = Object.values(hf).some(Boolean)

  // One filtered set of records feeds the cards, the class history and the student table
  const fr = records.filter(r => (!hf.batch || r.batchId === hf.batch) && (!hf.from || r.date >= hf.from) && (!hf.to || r.date <= hf.to))
  const sum = attendanceSummary(fr)
  const classes = new Set(fr.map(r => `${r.batchId}|${r.date}`)).size

  const sessionMap = new Map<string, AttendanceRecord[]>()
  fr.forEach(r => {
    const k = `${r.batchId}|${r.date}`
    sessionMap.set(k, [...(sessionMap.get(k) ?? []), r])
  })
  const sessionRows: SessionRow[] = [...sessionMap.entries()]
    .map(([k, recs]) => ({ id: k, batchId: recs[0].batchId, date: recs[0].date, ...attendanceSummary(recs) }))
    .sort((a, b) => b.date.localeCompare(a.date))

  const q = hf.q.trim().toLowerCase()
  const studentRows: StudentRow[] = students
    .filter(s => (!hf.batch || s.batchId === hf.batch) && (!q || s.name.toLowerCase().includes(q) || s.id.toLowerCase().includes(q)))
    .map(s => ({ id: s.id, student: s, ...attendanceSummary(fr.filter(r => r.studentId === s.id)) }))

  const sessionColumns: Column<SessionRow>[] = [
    { key: 'date', header: 'Class date', sort: r => r.date, render: r => fmtDate(r.date), className: 'whitespace-nowrap' },
    {
      key: 'batch', header: 'Batch', sort: r => r.batchId,
      render: r => (<div><p className="font-medium">{r.batchId}</p><p className="text-xs text-muted">{batchById.get(r.batchId)?.name}</p></div>),
    },
    { key: 'present', header: 'Present', sort: r => r.present, render: r => r.present },
    { key: 'absent', header: 'Absent', sort: r => r.absent, render: r => r.absent },
    { key: 'leave', header: 'Leave', sort: r => r.leave, render: r => r.leave },
    { key: 'percent', header: 'Attendance', sort: r => r.percent ?? -1, render: r => <PctBadge p={r.percent} /> },
    {
      key: 'actions', header: 'Actions',
      render: r => (
        <Button variant="secondary" onClick={() => { setSession({ batchId: r.batchId, date: r.date }); setTab('mark') }}>
          <Pencil className="h-3.5 w-3.5" /> Edit
        </Button>
      ),
    },
  ]

  const studentColumns: Column<StudentRow>[] = [
    {
      key: 'student', header: 'Student', sort: r => r.student.name.toLowerCase(),
      render: r => (<div><p className="font-medium">{r.student.name}</p><p className="text-xs text-muted">{r.student.id}</p></div>),
    },
    { key: 'batch', header: 'Batch', sort: r => r.student.batchId, render: r => r.student.batchId },
    { key: 'total', header: 'Classes marked', sort: r => r.total, render: r => r.total },
    { key: 'present', header: 'Present', sort: r => r.present, render: r => r.present },
    { key: 'absent', header: 'Absent', sort: r => r.absent, render: r => r.absent },
    { key: 'leave', header: 'Leave', sort: r => r.leave, render: r => r.leave },
    { key: 'percent', header: 'Attendance', sort: r => r.percent ?? -1, render: r => <PctBadge p={r.percent} /> },
    { key: 'view', header: 'Details', render: r => <Link to={`/students/${r.student.id}`} className="text-sm text-brand hover:underline">View profile</Link> },
  ]

  if (error) return <EmptyState title="Attendance could not load" hint={error} />

  return (
    <>
      <PageHeader title="Attendance" subtitle="Mark classes, review the history and track every student's attendance." />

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

      {tab === 'mark' ? (
        <MarkAttendance batches={batches} students={students} records={records} session={session} onSession={setSession} onSaved={async () => { await reload() }} />
      ) : (
        <>
          <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
            <Stat label="Total classes" value={classes} hint="Classes with attendance marked" />
            <Stat label="Present" value={sum.present} />
            <Stat label="Absent" value={sum.absent} />
            <Stat label="Leave" value={sum.leave} />
            <Stat label="Attendance" value={sum.percent === null ? '—' : `${sum.percent}%`} hint="Present ÷ marked. Leave counts as not present." />
          </div>

          <div className="mb-4 flex flex-wrap items-center gap-2">
            {tab === 'students' && <SearchBox value={hf.q} onChange={v => setHf(s => ({ ...s, q: v }))} placeholder="Search student name or ID" />}
            <FilterSelect label="All batches" value={hf.batch} onChange={v => setHf(s => ({ ...s, batch: v }))} options={batches.map(b => b.id)} />
            <label className="flex items-center gap-1.5 text-sm text-muted">
              From
              <input type="date" value={hf.from} max={hf.to || undefined} onChange={e => setHf(s => ({ ...s, from: e.target.value }))} className={`${inputCls} !mt-0 w-auto`} />
            </label>
            <label className="flex items-center gap-1.5 text-sm text-muted">
              To
              <input type="date" value={hf.to} min={hf.from || undefined} onChange={e => setHf(s => ({ ...s, to: e.target.value }))} className={`${inputCls} !mt-0 w-auto`} />
            </label>
            {filtersOn && <Button variant="ghost" onClick={() => setHf({ batch: '', from: '', to: '', q: '' })}>Clear filters</Button>}
          </div>

          {tab === 'history' ? (
            <DataTable rows={sessionRows} columns={sessionColumns} loading={loading} emptyTitle="No classes marked" emptyHint="Mark attendance, or widen the filters." />
          ) : (
            <DataTable rows={studentRows} columns={studentColumns} loading={loading} emptyTitle="No students match" />
          )}
        </>
      )}
    </>
  )
}