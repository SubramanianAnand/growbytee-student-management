import { useMemo, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react'
import { batchService } from '../../services/batchService'
import { employeeService } from '../../services/employeeService'
import { studentService } from '../../services/studentService'
import { useLoad } from '../../hooks/useLoad'
import { useToast } from '../../components/common/Toast'
import { Badge, Button, Card, ConfirmDialog, EmptyState, Modal, PageHeader } from '../../components/common/ui'
import { DataTable, type Column } from '../../components/common/DataTable'
import { FilterSelect, SearchBox } from '../../components/common/Field'
import { BATCH_STATUSES, COURSE_CODES, COURSE_NAMES, WEEK_DAYS, batchTone, studentTone } from '../../utils/constants'
import { fmtDate } from '../../utils/format'
import type { Batch, Employee, Student } from '../../types'
import BatchForm, { type BatchValues } from './BatchForm'

const load = () => Promise.all([batchService.getAll(), studentService.getAll(), employeeService.getAll()])

/** FS-APR-01 style: course code + start month + next free sequence number */
function makeBatchId(course: string, startDate: string, all: Batch[]) {
  const month = new Date(startDate).toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }).toUpperCase()
  const prefix = `${COURSE_CODES[course] ?? 'BT'}-${month}-`
  const max = all.filter(b => b.id.startsWith(prefix)).reduce((m, b) => Math.max(m, parseInt(b.id.slice(prefix.length), 10) || 0), 0)
  return `${prefix}${String(max + 1).padStart(2, '0')}`
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <Card className="!p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </Card>
  )
}

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button aria-label={label} title={label} onClick={onClick} className="rounded-md p-1.5 text-muted hover:bg-slate-100 hover:text-ink">
      {children}
    </button>
  )
}

export default function Batches() {
  const toast = useToast()
  const [params] = useSearchParams()
  const { data, loading, error, reload } = useLoad<[Batch[], Student[], Employee[]]>(load, [[], [], []])
  const [batches, students, employees] = data

  const employeeById = useMemo(() => new Map(employees.map(e => [e.id, e])), [employees])
  const trainers = useMemo(() => employees.filter(e => e.type === 'Trainer' && e.status === 'Active'), [employees])
  const enrolled = useMemo(() => {
    const m = new Map<string, Student[]>()
    students.forEach(s => m.set(s.batchId, [...(m.get(s.batchId) ?? []), s]))
    return m
  }, [students])
  const seats = (b: Batch) => (enrolled.get(b.id) ?? []).filter(s => s.status === 'Active').length

  const [f, setF] = useState({ q: params.get('q') ?? '', course: '', trainer: '', status: '' })
  const set = (k: keyof typeof f) => (v: string) => setF(s => ({ ...s, [k]: v }))
  const filtersOn = Object.values(f).some(Boolean)

  const [editing, setEditing] = useState<Batch | 'new' | null>(null)
  const [viewingId, setViewingId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<Batch | null>(null)
  const [assignId, setAssignId] = useState('')
  const viewing = batches.find(b => b.id === viewingId)

  const rows = useMemo(() => {
    const q = f.q.trim().toLowerCase()
    return batches.filter(
      b =>
        (!q || b.id.toLowerCase().includes(q) || b.name.toLowerCase().includes(q)) &&
        (!f.course || b.course === f.course) &&
        (!f.trainer || b.trainerId === f.trainer) &&
        (!f.status || b.status === f.status),
    )
  }, [batches, f])

  const totalCapacity = batches.reduce((a, b) => a + b.capacity, 0)
  const totalSeats = batches.reduce((a, b) => a + seats(b), 0)

  const save = async (v: BatchValues) => {
    const data = {
      course: v.course, name: v.name, startDate: v.startDate, endDate: v.endDate,
      timing: `${v.startTime} - ${v.endTime}`,
      days: WEEK_DAYS.filter(d => v.days.includes(d)) as string[], // keep week order
      trainerId: v.trainerId, capacity: v.capacity, status: v.status,
    }
    try {
      if (editing && editing !== 'new') {
        await batchService.update(editing.id, data)
        toast('Batch updated')
      } else {
        const id = makeBatchId(v.course, v.startDate, batches)
        await batchService.create({ ...data, id })
        toast(`Batch ${id} created`)
      }
      setEditing(null)
      await reload()
    } catch {
      toast('Could not save the batch. Try again.', false)
    }
  }

  const askDelete = (b: Batch) => {
    const n = enrolled.get(b.id)?.length ?? 0
    if (n > 0) return toast(`${b.name} has ${n} student(s). Move them to another batch before deleting it.`, false)
    setDeleting(b)
  }

  const remove = async () => {
    if (!deleting) return
    try {
      await batchService.delete(deleting.id)
      toast('Batch deleted')
      setDeleting(null)
      setViewingId(null)
      await reload()
    } catch {
      toast('Could not delete the batch. Try again.', false)
    }
  }

  const assign = async () => {
    const student = students.find(s => s.id === assignId)
    if (!viewing || !student) return
    if (seats(viewing) >= viewing.capacity) return toast('This batch is full.', false)
    try {
      await studentService.update(student.id, { batchId: viewing.id })
      toast(`${student.name} moved to ${viewing.id}`)
      setAssignId('')
      await reload()
    } catch {
      toast('Could not assign the student. Try again.', false)
    }
  }

  const columns: Column<Batch>[] = [
    { key: 'id', header: 'Batch ID', sort: b => b.id, className: 'whitespace-nowrap font-medium' },
    {
      key: 'name', header: 'Batch', sort: b => b.name.toLowerCase(),
      render: b => (<div><p className="font-medium">{b.name}</p><p className="text-xs text-muted">{b.course}</p></div>),
    },
    { key: 'trainer', header: 'Trainer', sort: b => employeeById.get(b.trainerId)?.name ?? '', render: b => employeeById.get(b.trainerId)?.name ?? '—' },
    {
      key: 'schedule', header: 'Schedule',
      render: b => (<div className="whitespace-nowrap"><p>{b.days.join(', ')}</p><p className="text-xs text-muted">{b.timing}</p></div>),
    },
    {
      key: 'dates', header: 'Duration', sort: b => b.startDate,
      render: b => <span className="whitespace-nowrap text-xs">{fmtDate(b.startDate)} to {fmtDate(b.endDate)}</span>,
    },
    {
      key: 'seats', header: 'Students', sort: b => seats(b) / b.capacity,
      render: b => {
        const used = seats(b)
        return (
          <div className="flex items-center gap-2">
            <div className="h-1.5 w-16 rounded-full bg-slate-200">
              <div className={`h-1.5 rounded-full ${used >= b.capacity ? 'bg-rose-500' : 'bg-brand'}`} style={{ width: `${Math.min(100, (used / b.capacity) * 100)}%` }} />
            </div>
            <span className="whitespace-nowrap text-xs text-muted">{used}/{b.capacity}</span>
          </div>
        )
      },
    },
    { key: 'status', header: 'Status', sort: b => b.status, render: b => <Badge tone={batchTone[b.status]}>{b.status}</Badge> },
    {
      key: 'actions', header: 'Actions',
      render: b => (
        <div className="flex gap-0.5">
          <IconBtn label={`View ${b.name}`} onClick={() => { setViewingId(b.id); setAssignId('') }}><Eye className="h-4 w-4" /></IconBtn>
          <IconBtn label={`Edit ${b.name}`} onClick={() => setEditing(b)}><Pencil className="h-4 w-4" /></IconBtn>
          <IconBtn label={`Delete ${b.name}`} onClick={() => askDelete(b)}><Trash2 className="h-4 w-4 text-rose-600" /></IconBtn>
        </div>
      ),
    },
  ]

  // Students who could be moved into the batch being viewed: same course, currently elsewhere, still studying
  const assignable = viewing
    ? students.filter(s => s.course === viewing.course && s.batchId !== viewing.id && (s.status === 'Active' || s.status === 'On Hold'))
    : []

  if (error) return <EmptyState title="Batches could not load" hint={error} />

  return (
    <>
      <PageHeader
        title="Batch management"
        subtitle="Schedules, trainers, capacity and enrolled students."
        actions={<Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> Create batch</Button>}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total batches" value={batches.length} />
        <Stat label="Running" value={batches.filter(b => b.status === 'Running').length} />
        <Stat label="Upcoming" value={batches.filter(b => b.status === 'Upcoming').length} />
        <Stat label="Seats filled" value={`${totalSeats} / ${totalCapacity}`} />
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <SearchBox value={f.q} onChange={set('q')} placeholder="Search batch ID or name" />
        <FilterSelect label="All courses" value={f.course} onChange={set('course')} options={COURSE_NAMES} />
        <FilterSelect label="All trainers" value={f.trainer} onChange={set('trainer')} options={trainers.map(t => ({ value: t.id, label: t.name }))} />
        <FilterSelect label="All statuses" value={f.status} onChange={set('status')} options={BATCH_STATUSES} />
        {filtersOn && <Button variant="ghost" onClick={() => setF({ q: '', course: '', trainer: '', status: '' })}>Clear filters</Button>}
      </div>

      <DataTable rows={rows} columns={columns} loading={loading} emptyTitle="No batches match" />

      <Modal open={editing !== null} title={editing === 'new' ? 'Create batch' : 'Edit batch'} onClose={() => setEditing(null)}>
        {editing && (
          <BatchForm
            key={editing === 'new' ? 'new' : editing.id}
            batch={editing === 'new' ? undefined : editing}
            batches={batches}
            trainers={trainers.map(t => ({ value: t.id, label: t.name }))}
            enrolledTotal={editing === 'new' ? 0 : (enrolled.get(editing.id)?.length ?? 0)}
            seatsUsed={editing === 'new' ? 0 : seats(editing)}
            onSave={save}
            onCancel={() => setEditing(null)}
          />
        )}
      </Modal>

      <Modal open={!!viewing} title="Batch details" side onClose={() => setViewingId(null)}>
        {viewing && (
          <div className="space-y-5">
            <div>
              <h3 className="text-lg font-semibold">{viewing.name}</h3>
              <p className="text-sm text-muted">{viewing.id}</p>
              <div className="mt-2"><Badge tone={batchTone[viewing.status]}>{viewing.status}</Badge></div>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              {([
                ['Course', viewing.course],
                ['Trainer', employeeById.get(viewing.trainerId)?.name ?? '—'],
                ['Days', viewing.days.join(', ')],
                ['Timing', viewing.timing],
                ['Starts', fmtDate(viewing.startDate)],
                ['Ends', fmtDate(viewing.endDate)],
                ['Seats', `${seats(viewing)} of ${viewing.capacity} taken`],
              ] as [string, string][]).map(([k, v]) => (
                <div key={k}><dt className="text-muted">{k}</dt><dd className="font-medium">{v}</dd></div>
              ))}
            </dl>

            <section>
              <h4 className="mb-1 text-sm font-semibold">Enrolled students ({enrolled.get(viewing.id)?.length ?? 0})</h4>
              {(enrolled.get(viewing.id) ?? []).length === 0 ? (
                <EmptyState title="No students yet" hint="Assign students below." />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {(enrolled.get(viewing.id) ?? []).map(s => (
                    <li key={s.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                      <Link to={`/students/${s.id}`} className="min-w-0 hover:underline">
                        <p className="truncate font-medium">{s.name}</p>
                        <p className="text-xs text-muted">{s.id}</p>
                      </Link>
                      <Badge tone={studentTone[s.status]}>{s.status}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="border-t border-slate-200 pt-4">
              <h4 className="mb-2 text-sm font-semibold">Assign a student to this batch</h4>
              <div className="flex gap-2">
                <select
                  aria-label="Student to assign"
                  value={assignId}
                  onChange={e => setAssignId(e.target.value)}
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">{assignable.length ? 'Select a student' : `No other ${viewing.course} students`}</option>
                  {assignable.map(s => (
                    <option key={s.id} value={s.id}>{s.name} · now in {s.batchId}</option>
                  ))}
                </select>
                <Button onClick={assign} disabled={!assignId}>Assign</Button>
              </div>
              <p className="mt-1 text-xs text-muted">A student belongs to one batch, so this moves them out of their current batch.</p>
            </section>

            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => { setEditing(viewing); setViewingId(null) }}>Edit batch</Button>
              <Button variant="ghost" onClick={() => askDelete(viewing)}>Delete</Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        message={`Delete the batch ${deleting?.name ?? ''}? This cannot be undone.`}
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />
    </>
  )
}