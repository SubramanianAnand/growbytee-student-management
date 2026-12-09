import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react'
import { batchService } from '../../services/batchService'
import { feeService } from '../../services/feeService'
import { deleteStudentCascade, studentService } from '../../services/studentService'
import { useLoad } from '../../hooks/useLoad'
import { useToast } from '../../components/common/Toast'
import { Badge, Button, ConfirmDialog, EmptyState, PageHeader } from '../../components/common/ui'
import { DataTable, type Column } from '../../components/common/DataTable'
import { FilterSelect, SearchBox } from '../../components/common/Field'
import { COURSE_NAMES, MODES, STUDENT_STATUSES, feeTone, studentTone } from '../../utils/constants'
import { fmtDate } from '../../utils/format'
import { feeStatus, scheduleProgress } from '../../utils/derive'
import type { Batch, Student } from '../../types'
import type { Fee } from '../../types/records'

const load = () => Promise.all([studentService.getAll(), batchService.getAll(), feeService.getAll()])

const EMPTY_FILTERS = { q: '', course: '', batch: '', status: '', mode: '' }

export default function Students() {
  const toast = useToast()
  const { data, loading, error, reload } = useLoad<[Student[], Batch[], Fee[]]>(load, [[], [], []])
  const [students, batches, fees] = data

  const batchById = useMemo(() => new Map(batches.map(b => [b.id, b])), [batches])
  const feeByStudent = useMemo(() => new Map(fees.map(f => [f.studentId, f])), [fees])

  const [f, setF] = useState(EMPTY_FILTERS)
  const set = (k: keyof typeof f) => (v: string) => setF(s => ({ ...s, [k]: v }))
  const filtersOn = Object.values(f).some(Boolean)
  const [deleting, setDeleting] = useState<Student | null>(null)

  const rows = useMemo(() => {
    const q = f.q.trim().toLowerCase()
    return students.filter(
      s =>
        (!q || [s.name, s.id, s.mobile, s.email].some(x => x.toLowerCase().includes(q))) &&
        (!f.course || s.course === f.course) &&
        (!f.batch || s.batchId === f.batch) &&
        (!f.status || s.status === f.status) &&
        (!f.mode || s.mode === f.mode),
    )
  }, [students, f])

  const changeStatus = async (s: Student, status: Student['status']) => {
    try {
      await studentService.update(s.id, { status })
      toast(`${s.name} marked ${status}`)
      await reload()
    } catch {
      toast('Could not update the status. Try again.', false)
    }
  }

  const remove = async () => {
    if (!deleting) return
    try {
      await deleteStudentCascade(deleting.id)
      toast(`${deleting.name} deleted`)
      setDeleting(null)
      await reload()
    } catch {
      toast('Could not delete the student. Try again.', false)
    }
  }

  const columns: Column<Student>[] = [
    { key: 'id', header: 'Student ID', sort: s => s.id, className: 'whitespace-nowrap' },
    {
      key: 'name', header: 'Name', sort: s => s.name.toLowerCase(),
      render: s => (
        <div className="flex items-center gap-3">
          {s.photo ? (
            <img src={s.photo} alt="" className="h-8 w-8 rounded-full object-cover" />
          ) : (
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand">
              {s.name[0]}
            </span>
          )}
          <div>
            <p className="font-medium">{s.name}</p>
            <p className="text-xs text-muted">{s.email}</p>
          </div>
        </div>
      ),
    },
    { key: 'course', header: 'Course', sort: s => s.course },
    { key: 'batchId', header: 'Batch', sort: s => s.batchId, className: 'whitespace-nowrap' },
    { key: 'joiningDate', header: 'Joining date', sort: s => s.joiningDate, render: s => fmtDate(s.joiningDate), className: 'whitespace-nowrap' },
    { key: 'mode', header: 'Mode', sort: s => s.mode },
    {
      key: 'fee', header: 'Fee status', sort: s => feeStatus(feeByStudent.get(s.id)),
      render: s => {
        const st = feeStatus(feeByStudent.get(s.id))
        return <Badge tone={feeTone[st]}>{st}</Badge>
      },
    },
    {
      key: 'progress', header: 'Progress', sort: s => scheduleProgress(batchById.get(s.batchId)),
      render: s => {
        const p = scheduleProgress(batchById.get(s.batchId))
        return (
          <div className="flex items-center gap-2">
            <div className="h-1.5 w-20 rounded-full bg-slate-200">
              <div className="h-1.5 rounded-full bg-teal" style={{ width: `${p}%` }} />
            </div>
            <span className="text-xs text-muted">{p}%</span>
          </div>
        )
      },
    },
    {
      key: 'status', header: 'Status', sort: s => s.status,
      render: s => <Badge tone={studentTone[s.status]}>{s.status}</Badge>,
    },
    {
      key: 'actions', header: 'Actions',
      render: s => (
        <div className="flex items-center gap-1">
          <Link to={`/students/${s.id}`} aria-label={`View ${s.name}`} title="View profile" className="rounded-md p-1.5 text-muted hover:bg-slate-100 hover:text-ink">
            <Eye className="h-4 w-4" />
          </Link>
          <Link to={`/registration?edit=${s.id}`} aria-label={`Edit ${s.name}`} title="Edit registration" className="rounded-md p-1.5 text-muted hover:bg-slate-100 hover:text-ink">
            <Pencil className="h-4 w-4" />
          </Link>
          <button onClick={() => setDeleting(s)} aria-label={`Delete ${s.name}`} title="Delete student" className="rounded-md p-1.5 hover:bg-slate-100">
            <Trash2 className="h-4 w-4 text-rose-600" />
          </button>
          <select
            aria-label={`Change status of ${s.name}`}
            value={s.status}
            onChange={e => changeStatus(s, e.target.value as Student['status'])}
            className="ml-1 rounded-md border border-slate-200 bg-white px-1.5 py-1 text-xs"
          >
            {STUDENT_STATUSES.map(st => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>
        </div>
      ),
    },
  ]

  if (error) return <EmptyState title="Students could not load" hint={error} />

  return (
    <>
      <PageHeader
        title="Students"
        subtitle={`${students.length} registered students`}
        actions={
          <Link to="/registration">
            <span className="inline-flex items-center gap-2 rounded-lg bg-brand px-3.5 py-2 text-sm font-medium text-white hover:bg-brand-dark">
              <Plus className="h-4 w-4" /> Add student
            </span>
          </Link>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <SearchBox value={f.q} onChange={set('q')} placeholder="Search name, ID, mobile or email" />
        <FilterSelect label="All courses" value={f.course} onChange={set('course')} options={COURSE_NAMES} />
        <FilterSelect label="All batches" value={f.batch} onChange={set('batch')} options={batches.map(b => b.id)} />
        <FilterSelect label="All statuses" value={f.status} onChange={set('status')} options={STUDENT_STATUSES} />
        <FilterSelect label="All modes" value={f.mode} onChange={set('mode')} options={MODES} />
        {filtersOn && <Button variant="ghost" onClick={() => setF(EMPTY_FILTERS)}>Clear filters</Button>}
      </div>

      <DataTable rows={rows} columns={columns} loading={loading} emptyTitle="No students match" />
      <p className="mt-3 text-xs text-muted">
        Progress is the share of the batch schedule that has passed (start date to end date). Class-based progress arrives with attendance and class reports.
      </p>

      <ConfirmDialog
        open={!!deleting}
        message={`Delete ${deleting?.name ?? 'this student'}? Their fee records and attendance will be deleted too. This cannot be undone.`}
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />
    </>
  )
}