import { useState, type ReactNode } from 'react'
import { Eye, Pencil, Plus, UserPlus } from 'lucide-react'
import { allocationService } from '../../services/allocationService'
import { batchService } from '../../services/batchService'
import { employeeService } from '../../services/employeeService'
import { studentService } from '../../services/studentService'
import { useLoad } from '../../hooks/useLoad'
import { useToast } from '../../components/common/Toast'
import { Badge, Button, Card, EmptyState, Modal, PageHeader } from '../../components/common/ui'
import { DataTable, type Column } from '../../components/common/DataTable'
import { FilterSelect, SearchBox } from '../../components/common/Field'
import { EMPLOYEE_TYPES } from '../../utils/constants'
import { fmtDate, today } from '../../utils/format'
import type { Batch, Employee, Student } from '../../types'
import type { Allocation } from '../../types/records'
import AllocationForm, { type AllocationValues } from './AllocationForm'
import EmployeeForm, { type EmployeeValues } from './EmployeeForm'
import { useSearchParams } from 'react-router-dom'

type Data = [Employee[], Batch[], Student[], Allocation[]]
const load = () => Promise.all([employeeService.getAll(), batchService.getAll(), studentService.getAll(), allocationService.getAll()])

const nextEmployeeId = (all: Employee[]) =>
  `EMP-${String(all.reduce((m, e) => Math.max(m, parseInt(e.id.slice(4), 10) || 0), 0) + 1).padStart(3, '0')}`

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <Card className="!p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </Card>
  )
}

function IconBtn({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button aria-label={label} title={label} onClick={onClick} disabled={disabled} className="rounded-md p-1.5 text-muted hover:bg-slate-100 hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent">
      {children}
    </button>
  )
}

const ALLOC_OPTIONS = [
  { value: 'allocated', label: 'Allocated' },
  { value: 'available', label: 'Available' },
]

export default function EmployeeAllocation() {
  const toast = useToast()
  const [params] = useSearchParams()
  const { data, loading, error, reload } = useLoad<Data>(load, [[], [], [], []])
  const [employees, batches, students, allocations] = data

  const batchById = new Map(batches.map(b => [b.id, b]))
  const studentById = new Map(students.map(s => [s.id, s]))
  const employeeById = new Map(employees.map(e => [e.id, e]))

  // Batches an employee leads (set in Batch Management) and their active allocations
  const leadBy = new Map<string, Batch[]>()
  batches.filter(b => b.status !== 'Completed').forEach(b => leadBy.set(b.trainerId, [...(leadBy.get(b.trainerId) ?? []), b]))
  const activeBy = new Map<string, Allocation[]>()
  allocations.filter(a => a.status === 'Active').forEach(a => activeBy.set(a.employeeId, [...(activeBy.get(a.employeeId) ?? []), a]))
  const workload = (e: Employee) => (leadBy.get(e.id)?.length ?? 0) + (activeBy.get(e.id)?.length ?? 0)

  const targetName = (a: Allocation) =>
    a.targetType === 'Batch' ? (batchById.get(a.targetId)?.name ?? a.targetId) : (studentById.get(a.targetId)?.name ?? a.targetId)
  const allocBatch = (a: Allocation) => (a.targetType === 'Batch' ? a.targetId : studentById.get(a.targetId)?.batchId)

  const [tab, setTab] = useState<'employees' | 'history'>('employees')
  const [ef, setEf] = useState({ q: params.get('q') ?? '', type: '', batch: '', alloc: '', status: '' })
  const [hf, setHf] = useState({ q: '', status: '', type: '', batch: '' })
  const [editing, setEditing] = useState<Employee | 'new' | null>(null)
  const [viewingId, setViewingId] = useState<string | null>(null)
  const [allocatingId, setAllocatingId] = useState<string | null>(null)
  const viewing = employees.find(e => e.id === viewingId)
  const allocating = employees.find(e => e.id === allocatingId)

  const batchOptions = batches.map(b => ({ value: b.id, label: b.id }))

  const empRows = employees.filter(e => {
    const q = ef.q.trim().toLowerCase()
    const inBatch =
      !ef.batch ||
      (leadBy.get(e.id) ?? []).some(b => b.id === ef.batch) ||
      (activeBy.get(e.id) ?? []).some(a => a.targetType === 'Batch' && a.targetId === ef.batch)
    return (
      (!q || [e.name, e.id, e.email].some(x => x.toLowerCase().includes(q))) &&
      (!ef.type || e.type === ef.type) &&
      inBatch &&
      (!ef.alloc || (ef.alloc === 'allocated' ? workload(e) > 0 : workload(e) === 0)) &&
      (!ef.status || e.status === ef.status)
    )
  })

  const histRows = [...allocations]
    .sort((a, b) => b.startDate.localeCompare(a.startDate))
    .filter(a => {
      const q = hf.q.trim().toLowerCase()
      const emp = employeeById.get(a.employeeId)
      return (
        (!q || (emp?.name ?? '').toLowerCase().includes(q) || targetName(a).toLowerCase().includes(q) || a.role.toLowerCase().includes(q)) &&
        (!hf.status || a.status === hf.status) &&
        (!hf.type || emp?.type === hf.type) &&
        (!hf.batch || allocBatch(a) === hf.batch)
      )
    })

  const activeEmployees = employees.filter(e => e.status === 'Active')

  const saveEmployee = async (v: EmployeeValues) => {
    try {
      if (editing && editing !== 'new') {
        await employeeService.update(editing.id, v)
        toast('Employee updated')
      } else {
        const id = nextEmployeeId(employees)
        await employeeService.create({ ...v, id })
        toast(`${v.name} added as ${id}`)
      }
      setEditing(null)
      await reload()
    } catch {
      toast('Could not save the employee. Try again.', false)
    }
  }

  const saveAllocation = async (v: AllocationValues) => {
    if (!allocating) return
    try {
      await allocationService.create({
        employeeId: allocating.id, targetType: v.targetType, targetId: v.targetId,
        role: v.role, startDate: v.startDate, endDate: '', status: 'Active', remarks: v.remarks,
      })
      toast(`${allocating.name} allocated`)
      setAllocatingId(null)
      await reload()
    } catch {
      toast('Could not save the allocation. Try again.', false)
    }
  }

  const endAllocation = async (a: Allocation) => {
    try {
      await allocationService.update(a.id, { status: 'Ended', endDate: today() })
      toast('Allocation ended')
      await reload()
    } catch {
      toast('Could not end the allocation. Try again.', false)
    }
  }

  const empColumns: Column<Employee>[] = [
    { key: 'name', header: 'Employee', sort: e => e.name.toLowerCase(), render: e => (<div><p className="font-medium">{e.name}</p><p className="text-xs text-muted">{e.id}</p></div>) },
    { key: 'type', header: 'Type', sort: e => e.type, render: e => <Badge tone="brand">{e.type}</Badge> },
    { key: 'contact', header: 'Contact', render: e => (<div className="text-xs"><p>{e.email}</p><p className="text-muted">{e.mobile}</p></div>) },
    { key: 'lead', header: 'Lead batches', sort: e => leadBy.get(e.id)?.length ?? 0, render: e => leadBy.get(e.id)?.length ?? 0 },
    { key: 'active', header: 'Allocations', sort: e => activeBy.get(e.id)?.length ?? 0, render: e => activeBy.get(e.id)?.length ?? 0 },
    {
      key: 'availability', header: 'Availability', sort: e => workload(e),
      render: e => (e.status === 'Inactive' ? <Badge>Inactive</Badge> : workload(e) > 0 ? <Badge tone="warning">Allocated</Badge> : <Badge tone="success">Available</Badge>),
    },
    { key: 'status', header: 'Status', sort: e => e.status, render: e => <Badge tone={e.status === 'Active' ? 'success' : 'neutral'}>{e.status}</Badge> },
    {
      key: 'actions', header: 'Actions',
      render: e => (
        <div className="flex gap-0.5">
          <IconBtn label={`View ${e.name}`} onClick={() => setViewingId(e.id)}><Eye className="h-4 w-4" /></IconBtn>
          <IconBtn label={`Edit ${e.name}`} onClick={() => setEditing(e)}><Pencil className="h-4 w-4" /></IconBtn>
          <IconBtn label={`Allocate ${e.name}`} disabled={e.status === 'Inactive'} onClick={() => setAllocatingId(e.id)}><UserPlus className="h-4 w-4" /></IconBtn>
        </div>
      ),
    },
  ]

  const histColumns: Column<Allocation>[] = [
    { key: 'employee', header: 'Employee', sort: a => employeeById.get(a.employeeId)?.name ?? '', render: a => (<div><p className="font-medium">{employeeById.get(a.employeeId)?.name ?? a.employeeId}</p><p className="text-xs text-muted">{employeeById.get(a.employeeId)?.type}</p></div>) },
    { key: 'target', header: 'Allocated to', sort: a => targetName(a), render: a => (<div><p>{targetName(a)}</p><p className="text-xs text-muted">{a.targetType} · {a.targetId}</p></div>) },
    { key: 'role', header: 'Responsibility', sort: a => a.role, render: a => (<div><p>{a.role}</p>{a.remarks && <p className="text-xs text-muted">{a.remarks}</p>}</div>) },
    { key: 'start', header: 'Start', sort: a => a.startDate, render: a => fmtDate(a.startDate), className: 'whitespace-nowrap' },
    { key: 'end', header: 'End', sort: a => a.endDate || '9999', render: a => fmtDate(a.endDate), className: 'whitespace-nowrap' },
    { key: 'status', header: 'Status', sort: a => a.status, render: a => <Badge tone={a.status === 'Active' ? 'success' : 'neutral'}>{a.status}</Badge> },
    { key: 'actions', header: 'Actions', render: a => (a.status === 'Active' ? <Button variant="secondary" onClick={() => endAllocation(a)}>End</Button> : null) },
  ]

  if (error) return <EmptyState title="Employees could not load" hint={error} />

  return (
    <>
      <PageHeader
        title="Employee / trainer allocation"
        subtitle="Employees, their batches and students, and the allocation history."
        actions={<Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> Add employee</Button>}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total employees" value={employees.length} />
        <Stat label="Active trainers" value={activeEmployees.filter(e => e.type === 'Trainer').length} />
        <Stat label="Active allocations" value={allocations.filter(a => a.status === 'Active').length} />
        <Stat label="Available now" value={activeEmployees.filter(e => workload(e) === 0).length} />
      </div>

      <div role="tablist" className="mb-4 flex gap-1 border-b border-slate-200">
        {([['employees', 'Employees'], ['history', 'Allocation history']] as const).map(([k, label]) => (
          <button
            key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${tab === k ? 'border-brand text-brand' : 'border-transparent text-muted hover:text-ink'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'employees' ? (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            <SearchBox value={ef.q} onChange={v => setEf(s => ({ ...s, q: v }))} placeholder="Search name, ID or email" />
            <FilterSelect label="All types" value={ef.type} onChange={v => setEf(s => ({ ...s, type: v }))} options={EMPLOYEE_TYPES} />
            <FilterSelect label="All batches" value={ef.batch} onChange={v => setEf(s => ({ ...s, batch: v }))} options={batchOptions} />
            <FilterSelect label="Any allocation" value={ef.alloc} onChange={v => setEf(s => ({ ...s, alloc: v }))} options={ALLOC_OPTIONS} />
            <FilterSelect label="Any status" value={ef.status} onChange={v => setEf(s => ({ ...s, status: v }))} options={['Active', 'Inactive']} />
            {Object.values(ef).some(Boolean) && <Button variant="ghost" onClick={() => setEf({ q: '', type: '', batch: '', alloc: '', status: '' })}>Clear filters</Button>}
          </div>
          <DataTable rows={empRows} columns={empColumns} loading={loading} emptyTitle="No employees match" />
        </>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            <SearchBox value={hf.q} onChange={v => setHf(s => ({ ...s, q: v }))} placeholder="Search employee, target or responsibility" />
            <FilterSelect label="Any status" value={hf.status} onChange={v => setHf(s => ({ ...s, status: v }))} options={['Active', 'Ended']} />
            <FilterSelect label="All types" value={hf.type} onChange={v => setHf(s => ({ ...s, type: v }))} options={EMPLOYEE_TYPES} />
            <FilterSelect label="All batches" value={hf.batch} onChange={v => setHf(s => ({ ...s, batch: v }))} options={batchOptions} />
            {Object.values(hf).some(Boolean) && <Button variant="ghost" onClick={() => setHf({ q: '', status: '', type: '', batch: '' })}>Clear filters</Button>}
          </div>
          <DataTable rows={histRows} columns={histColumns} loading={loading} emptyTitle="No allocations match" />
        </>
      )}

      {/* Add / edit employee */}
      <Modal open={editing !== null} title={editing === 'new' ? 'Add employee' : 'Edit employee'} onClose={() => setEditing(null)}>
        {editing && (
          <EmployeeForm
            key={editing === 'new' ? 'new' : editing.id}
            employee={editing === 'new' ? undefined : editing}
            employees={employees}
            leadBatchCount={editing === 'new' ? 0 : (leadBy.get(editing.id)?.length ?? 0)}
            activeAllocationCount={editing === 'new' ? 0 : (activeBy.get(editing.id)?.length ?? 0)}
            onSave={saveEmployee}
            onCancel={() => setEditing(null)}
          />
        )}
      </Modal>

      {/* Allocate */}
      <Modal open={!!allocating} title="Allocate employee" onClose={() => setAllocatingId(null)}>
        {allocating && (
          <AllocationForm
            key={allocating.id}
            employee={allocating}
            batches={batches}
            students={students}
            activeAllocations={activeBy.get(allocating.id) ?? []}
            leadBatchIds={(leadBy.get(allocating.id) ?? []).map(b => b.id)}
            onSave={saveAllocation}
            onCancel={() => setAllocatingId(null)}
          />
        )}
      </Modal>

      {/* Employee profile */}
      <Modal open={!!viewing} title="Employee profile" side onClose={() => setViewingId(null)}>
        {viewing && (
          <div className="space-y-5">
            <div>
              <h3 className="text-lg font-semibold">{viewing.name}</h3>
              <p className="text-sm text-muted">{viewing.id}</p>
              <div className="mt-2 flex gap-2">
                <Badge tone="brand">{viewing.type}</Badge>
                <Badge tone={viewing.status === 'Active' ? 'success' : 'neutral'}>{viewing.status}</Badge>
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-muted">Email</dt><dd className="break-words font-medium">{viewing.email}</dd></div>
              <div><dt className="text-muted">Mobile</dt><dd className="font-medium">{viewing.mobile}</dd></div>
            </dl>

            <section>
              <h4 className="mb-1 text-sm font-semibold">Lead trainer of</h4>
              {(leadBy.get(viewing.id) ?? []).length ? (
                <ul className="space-y-1 text-sm">
                  {(leadBy.get(viewing.id) ?? []).map(b => (<li key={b.id}>{b.name} <span className="text-muted">({b.id}) · {b.days.join(', ')} · {b.timing}</span></li>))}
                </ul>
              ) : (
                <p className="text-sm text-muted">Not leading any batch. Lead trainers are set in Batch Management.</p>
              )}
            </section>

            <section>
              <h4 className="mb-1 text-sm font-semibold">Current allocations</h4>
              {(activeBy.get(viewing.id) ?? []).length ? (
                <ul className="divide-y divide-slate-100">
                  {(activeBy.get(viewing.id) ?? []).map(a => (
                    <li key={a.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{a.role}</p>
                        <p className="truncate text-xs text-muted">{targetName(a)} ({a.targetType}) · since {fmtDate(a.startDate)}</p>
                      </div>
                      <Button variant="secondary" onClick={() => endAllocation(a)}>End</Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">No active allocations.</p>
              )}
            </section>

            <section>
              <h4 className="mb-1 text-sm font-semibold">Past allocations</h4>
              {allocations.filter(a => a.employeeId === viewing.id && a.status === 'Ended').length ? (
                <ul className="divide-y divide-slate-100">
                  {allocations.filter(a => a.employeeId === viewing.id && a.status === 'Ended').map(a => (
                    <li key={a.id} className="py-2.5 text-sm">
                      <p className="font-medium">{a.role}</p>
                      <p className="text-xs text-muted">{targetName(a)} · {fmtDate(a.startDate)} to {fmtDate(a.endDate)}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">No past allocations.</p>
              )}
            </section>

            <div className="flex gap-2">
              <Button disabled={viewing.status === 'Inactive'} onClick={() => { setAllocatingId(viewing.id); setViewingId(null) }}>Allocate</Button>
              <Button variant="secondary" onClick={() => { setEditing(viewing); setViewingId(null) }}>Edit</Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  )
}