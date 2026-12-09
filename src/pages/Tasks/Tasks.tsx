import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react'
import { batchService } from '../../services/batchService'
import { employeeService } from '../../services/employeeService'
import { studentService } from '../../services/studentService'
import { createTasks, deleteTasks, taskService, updateTasks } from '../../services/taskService'
import { useLoad } from '../../hooks/useLoad'
import { useToast } from '../../components/common/Toast'
import { Badge, Button, Card, EmptyState, Modal, PageHeader } from '../../components/common/ui'
import { DataTable, type Column } from '../../components/common/DataTable'
import { FilterSelect, SearchBox } from '../../components/common/Field'
import { PRIORITIES, TASK_STATUSES, priorityTone, taskStatusTone } from '../../utils/constants'
import { isTaskOverdue } from '../../utils/derive'
import { fmtDate, today } from '../../utils/format'
import type { Batch, Employee, Student } from '../../types'
import type { Task, TaskStatus } from '../../types/records'
import TaskForm, { type TaskValues } from './TaskForm'

const load = () => Promise.all([taskService.getAll(), studentService.getAll(), batchService.getAll(), employeeService.getAll()])

const EMPTY = { q: '', student: '', batch: '', status: '', priority: '', due: '' }
const DUE_OPTIONS = [
  { value: 'overdue', label: 'Overdue' },
  { value: 'week', label: 'Due in 7 days' },
]

const Stat = ({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: string; tone?: string }) => (
  <Card className="!p-4">
    <p className="text-sm text-muted">{label}</p>
    <p className={`mt-1 text-2xl font-semibold ${tone ?? ''}`}>{value}</p>
    {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
  </Card>
)

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button aria-label={label} title={label} onClick={onClick} className="rounded-md p-1.5 text-muted hover:bg-slate-100 hover:text-ink">
      {children}
    </button>
  )
}

export default function Tasks() {
  const toast = useToast()
  const { data, loading, error, reload } = useLoad<[Task[], Student[], Batch[], Employee[]]>(load, [[], [], [], []])
  const [tasks, students, batches, employees] = data
  const studentById = new Map(students.map(s => [s.id, s]))
  const trainerName = (id: string) => employees.find(e => e.id === id)?.name ?? id

  const [f, setF] = useState(EMPTY)
  const set = (k: keyof typeof f) => (v: string) => setF(s => ({ ...s, [k]: v }))
  const [editing, setEditing] = useState<Task | 'new' | null>(null)
  const [viewingId, setViewingId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<Task | null>(null)
  const [alsoGroup, setAlsoGroup] = useState(false)
  const viewing = tasks.find(t => t.id === viewingId)
  const groupOf = (t: Task) => (t.groupId ? tasks.filter(x => x.groupId === t.groupId) : [t])

  const q = f.q.trim().toLowerCase()
  const t0 = today()
  const week = new Date(Date.now() + 7 * 864e5).toLocaleDateString('en-CA')
  const rows = [...tasks]
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .filter(t => {
      const name = studentById.get(t.studentId)?.name ?? ''
      return (
        (!q || t.title.toLowerCase().includes(q) || name.toLowerCase().includes(q)) &&
        (!f.student || t.studentId === f.student) &&
        (!f.batch || t.batchId === f.batch) &&
        (!f.status || t.status === f.status) &&
        (!f.priority || t.priority === f.priority) &&
        (!f.due ||
          (f.due === 'overdue' ? isTaskOverdue(t) : t.status !== 'Completed' && t.dueDate >= t0 && t.dueDate <= week))
      )
    })

  const count = (s: TaskStatus) => tasks.filter(t => t.status === s).length
  const overdue = tasks.filter(t => isTaskOverdue(t)).length

  const changeStatus = async (t: Task, status: TaskStatus) => {
    try {
      await updateTasks([t.id], { status })
      toast(`Marked ${status}`)
      await reload()
    } catch {
      toast('Could not update the status. Try again.', false)
    }
  }

  const save = async (v: TaskValues) => {
    const shared = { title: v.title, description: v.description, assignedDate: v.assignedDate, dueDate: v.dueDate, priority: v.priority, trainerId: v.trainerId }
    try {
      if (editing && editing !== 'new') {
        await updateTasks([editing.id], { ...shared, status: v.status, trainerRemarks: v.trainerRemarks })
        if (v.applyToGroup && editing.groupId) {
          const others = tasks.filter(t => t.groupId === editing.groupId && t.id !== editing.id).map(t => t.id)
          if (others.length) await updateTasks(others, shared)
        }
        toast('Task updated')
      } else if (v.assignTo === 'Batch') {
        const roster = students.filter(s => s.batchId === v.batchId && s.status === 'Active')
        if (roster.length === 0) return toast('That batch has no active students.', false)
        await createTasks(roster.map(s => ({ ...shared, studentId: s.id, batchId: v.batchId, status: 'Not Started', trainerRemarks: v.trainerRemarks })), true)
        toast(`Task assigned to ${roster.length} students`)
      } else {
        await createTasks([{ ...shared, studentId: v.studentId, batchId: v.batchId, status: 'Not Started', trainerRemarks: v.trainerRemarks }], false)
        toast('Task created')
      }
      setEditing(null)
      await reload()
    } catch {
      toast('Could not save the task. Try again.', false)
    }
  }

  const remove = async () => {
    if (!deleting) return
    const ids = alsoGroup ? groupOf(deleting).map(t => t.id) : [deleting.id]
    try {
      await deleteTasks(ids)
      toast(ids.length > 1 ? `${ids.length} tasks deleted` : 'Task deleted')
      setDeleting(null)
      setViewingId(null)
      await reload()
    } catch {
      toast('Could not delete the task. Try again.', false)
    }
  }

  const columns: Column<Task>[] = [
    {
      key: 'title', header: 'Task', sort: t => t.title.toLowerCase(),
      render: t => (
        <div className="max-w-xs">
          <p className="truncate font-medium">{t.title}</p>
          {t.groupId && <p className="text-xs text-muted">Batch assignment</p>}
        </div>
      ),
    },
    {
      key: 'student', header: 'Student', sort: t => studentById.get(t.studentId)?.name ?? '',
      render: t => (<div><p>{studentById.get(t.studentId)?.name ?? t.studentId}</p><p className="text-xs text-muted">{t.batchId}</p></div>),
    },
    { key: 'priority', header: 'Priority', sort: t => PRIORITIES.indexOf(t.priority), render: t => <Badge tone={priorityTone[t.priority]}>{t.priority}</Badge> },
    {
      key: 'due', header: 'Due', sort: t => t.dueDate,
      render: t => (
        <div className="flex items-center gap-2 whitespace-nowrap">
          {fmtDate(t.dueDate)}
          {isTaskOverdue(t) && <Badge tone="danger">Overdue</Badge>}
        </div>
      ),
    },
    {
      key: 'status', header: 'Status', sort: t => TASK_STATUSES.indexOf(t.status),
      render: t => (
        <select
          aria-label={`Status of ${t.title} for ${studentById.get(t.studentId)?.name ?? t.studentId}`}
          value={t.status}
          onChange={e => changeStatus(t, e.target.value as TaskStatus)}
          className="rounded-md border border-slate-200 bg-white px-1.5 py-1 text-xs"
        >
          {TASK_STATUSES.map(s => (<option key={s} value={s}>{s}</option>))}
        </select>
      ),
    },
    {
      key: 'actions', header: 'Actions',
      render: t => (
        <div className="flex gap-0.5">
          <IconBtn label={`View ${t.title}`} onClick={() => setViewingId(t.id)}><Eye className="h-4 w-4" /></IconBtn>
          <IconBtn label={`Edit ${t.title}`} onClick={() => setEditing(t)}><Pencil className="h-4 w-4" /></IconBtn>
          <IconBtn label={`Delete ${t.title}`} onClick={() => { setDeleting(t); setAlsoGroup(false) }}><Trash2 className="h-4 w-4 text-rose-600" /></IconBtn>
        </div>
      ),
    },
  ]

  if (error) return <EmptyState title="Tasks could not load" hint={error} />

  const others = deleting ? groupOf(deleting).length - 1 : 0

  return (
    <>
      <PageHeader
        title="Student tasks"
        subtitle="Assign work to a student or a whole batch and follow it to completion."
        actions={<Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> New task</Button>}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Total tasks" value={tasks.length} />
        <Stat label="Open" value={count('Not Started') + count('In Progress')} hint="Not started or in progress" />
        <Stat label="Submitted" value={count('Submitted')} hint="Waiting for the trainer" />
        <Stat label="Completed" value={count('Completed')} />
        <Stat label="Overdue" value={overdue} tone={overdue ? 'text-rose-600' : ''} hint="Open and past the due date" />
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <SearchBox value={f.q} onChange={set('q')} placeholder="Search task or student" />
        <FilterSelect label="All students" value={f.student} onChange={set('student')} options={students.map(s => ({ value: s.id, label: s.name }))} />
        <FilterSelect label="All batches" value={f.batch} onChange={set('batch')} options={batches.map(b => b.id)} />
        <FilterSelect label="All statuses" value={f.status} onChange={set('status')} options={TASK_STATUSES} />
        <FilterSelect label="All priorities" value={f.priority} onChange={set('priority')} options={PRIORITIES} />
        <FilterSelect label="Any due date" value={f.due} onChange={set('due')} options={DUE_OPTIONS} />
        {Object.values(f).some(Boolean) && <Button variant="ghost" onClick={() => setF(EMPTY)}>Clear filters</Button>}
      </div>

      <DataTable rows={rows} columns={columns} loading={loading} emptyTitle="No tasks match" emptyHint="Create a task, or change the filters." />

      <Modal open={editing !== null} title={editing === 'new' ? 'New task' : 'Edit task'} onClose={() => setEditing(null)}>
        {editing && (
          <TaskForm
            key={editing === 'new' ? 'new' : editing.id}
            task={editing === 'new' ? undefined : editing}
            students={students}
            batches={batches}
            trainers={employees.filter(e => e.type === 'Trainer' && e.status === 'Active')}
            groupSize={editing === 'new' ? 1 : groupOf(editing).length}
            onSave={save}
            onCancel={() => setEditing(null)}
          />
        )}
      </Modal>

      <Modal open={!!viewing} title="Task details" side onClose={() => setViewingId(null)}>
        {viewing && (
          <div className="space-y-5">
            <div>
              <h3 className="text-lg font-semibold">{viewing.title}</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                <Badge tone={taskStatusTone[viewing.status]}>{viewing.status}</Badge>
                <Badge tone={priorityTone[viewing.priority]}>{viewing.priority} priority</Badge>
                {isTaskOverdue(viewing) && <Badge tone="danger">Overdue</Badge>}
              </div>
            </div>
            <p className="whitespace-pre-line text-sm">{viewing.description}</p>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div>
                <dt className="text-muted">Student</dt>
                <dd className="font-medium"><Link to={`/students/${viewing.studentId}`} className="hover:underline">{studentById.get(viewing.studentId)?.name ?? viewing.studentId}</Link></dd>
              </div>
              <div><dt className="text-muted">Batch</dt><dd className="font-medium">{viewing.batchId}</dd></div>
              <div><dt className="text-muted">Assigned</dt><dd className="font-medium">{fmtDate(viewing.assignedDate)}</dd></div>
              <div><dt className="text-muted">Due</dt><dd className="font-medium">{fmtDate(viewing.dueDate)}</dd></div>
              <div><dt className="text-muted">Trainer</dt><dd className="font-medium">{trainerName(viewing.trainerId)}</dd></div>
              {viewing.groupId && <div><dt className="text-muted">Assignment</dt><dd className="font-medium">Shared with {groupOf(viewing).length - 1} other student(s)</dd></div>}
              <div className="col-span-2"><dt className="text-muted">Trainer remarks</dt><dd className="font-medium">{viewing.trainerRemarks || '—'}</dd></div>
            </dl>
            <label className="block text-sm font-medium">
              Update status
              <select
                value={viewing.status}
                onChange={e => changeStatus(viewing, e.target.value as TaskStatus)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {TASK_STATUSES.map(s => (<option key={s} value={s}>{s}</option>))}
              </select>
            </label>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => { setEditing(viewing); setViewingId(null) }}>Edit</Button>
              <Button variant="ghost" onClick={() => { setDeleting(viewing); setAlsoGroup(false) }}>Delete</Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={!!deleting} title="Please confirm" onClose={() => setDeleting(null)}>
        <p className="mb-4 text-sm text-muted">
          Delete “{deleting?.title}” for {deleting ? (studentById.get(deleting.studentId)?.name ?? deleting.studentId) : ''}? This cannot be undone.
        </p>
        {others > 0 && (
          <label className="mb-4 flex items-start gap-2 text-sm">
            <input type="checkbox" checked={alsoGroup} onChange={e => setAlsoGroup(e.target.checked)} className="mt-0.5" />
            Also delete it for the other {others} student(s) in this batch assignment
          </label>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleting(null)}>Cancel</Button>
          <Button variant="danger" onClick={remove}>Delete</Button>
        </div>
      </Modal>
    </>
  )
}