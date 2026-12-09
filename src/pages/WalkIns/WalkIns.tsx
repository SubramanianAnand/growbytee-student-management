import { useMemo, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Eye, Pencil, Plus, Trash2, UserCheck } from 'lucide-react'
import { walkinService } from '../../services/walkinService'
import { employeeService } from '../../services/employeeService'
import { useLoad } from '../../hooks/useLoad'
import { useToast } from '../../components/common/Toast'
import { Badge, Button, Card, ConfirmDialog, EmptyState, Modal, PageHeader } from '../../components/common/ui'
import { DataTable, type Column } from '../../components/common/DataTable'
import { FilterSelect, SearchBox } from '../../components/common/Field'
import { COURSE_NAMES, LEAD_STATUSES, SOURCES, leadTone } from '../../utils/constants'
import { fmtDate, today } from '../../utils/format'
import type { Employee, LeadStatus, WalkIn } from '../../types'
import WalkInForm, { type WalkInValues } from './WalkInForm'

const load = () => Promise.all([walkinService.getAll(), employeeService.getAll()])

const CLOSED: LeadStatus[] = ['Admission', 'Not Interested']
// The only forward step from each status. Interested -> Admission happens via "Convert to student".
const NEXT: Partial<Record<LeadStatus, LeadStatus>> = { New: 'Contacted', Contacted: 'Counselling', Counselling: 'Interested' }
const isOverdue = (w: WalkIn) => !CLOSED.includes(w.status) && w.followUpDate < today()

const FOLLOW_OPTIONS = [
  { value: 'overdue', label: 'Overdue' },
  { value: 'today', label: 'Due today' },
  { value: 'week', label: 'Next 7 days' },
]

function Stat({ label, value, tone }: { label: string; value: ReactNode; tone?: string }) {
  return (
    <Card className="!p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${tone ?? ''}`}>{value}</p>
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

export default function WalkIns() {
  const nav = useNavigate()
  const toast = useToast()
  const [params] = useSearchParams()
  const { data, loading, error, reload } = useLoad<[WalkIn[], Employee[]]>(load, [[], []])
  const [walkins, employees] = data

  const counsellors = useMemo(
    () => employees.filter(e => e.type === 'Counsellor' && e.status === 'Active').map(e => e.name),
    [employees],
  )

  const [f, setF] = useState({ q: params.get('q') ?? '', status: '', course: '', source: '', counsellor: '', follow: '' })
  const set = (k: keyof typeof f) => (v: string) => setF(s => ({ ...s, [k]: v }))
  const filtersOn = Object.values(f).some(Boolean)

  const [editing, setEditing] = useState<WalkIn | 'new' | null>(null)
  const [viewing, setViewing] = useState<WalkIn | null>(null)
  const [deleting, setDeleting] = useState<WalkIn | null>(null)

  const rows = useMemo(() => {
    const q = f.q.trim().toLowerCase()
    const t = today()
    const week = new Date(Date.now() + 7 * 864e5).toLocaleDateString('en-CA')
    return walkins.filter(
      w =>
        (!q || [w.name, w.mobile, w.email].some(x => x.toLowerCase().includes(q))) &&
        (!f.status || w.status === f.status) &&
        (!f.course || w.course === f.course) &&
        (!f.source || w.source === f.source) &&
        (!f.counsellor || w.counsellor === f.counsellor) &&
        (!f.follow ||
          (f.follow === 'overdue'
            ? isOverdue(w)
            : !CLOSED.includes(w.status) &&
              (f.follow === 'today' ? w.followUpDate === t : w.followUpDate >= t && w.followUpDate <= week))),
    )
  }, [walkins, f])

  const stats = {
    total: walkins.length,
    open: walkins.filter(w => !CLOSED.includes(w.status)).length,
    interested: walkins.filter(w => w.status === 'Interested').length,
    converted: walkins.filter(w => w.status === 'Admission').length,
    overdue: walkins.filter(isOverdue).length,
  }
  const rate = stats.total ? Math.round((stats.converted / stats.total) * 100) : 0

  const save = async (v: WalkInValues) => {
    try {
      if (editing && editing !== 'new') {
        await walkinService.update(editing.id, v)
        toast('Enquiry updated')
      } else {
        await walkinService.create(v)
        toast('Enquiry added')
      }
      setEditing(null)
      await reload()
    } catch {
      toast('Could not save the enquiry. Try again.', false)
    }
  }

  const move = async (w: WalkIn, status: LeadStatus) => {
    try {
      const updated = await walkinService.update(w.id, { status })
      toast(`Status changed to ${status}`)
      await reload()
      if (updated) setViewing(updated)
    } catch {
      toast('Could not update the status. Try again.', false)
    }
  }

  const remove = async () => {
    if (!deleting) return
    try {
      await walkinService.delete(deleting.id)
      toast('Enquiry deleted')
      setDeleting(null)
      setViewing(null)
      await reload()
    } catch {
      toast('Could not delete the enquiry. Try again.', false)
    }
  }

  const columns: Column<WalkIn>[] = [
    {
      key: 'name', header: 'Student', sort: w => w.name.toLowerCase(),
      render: w => (<div><p className="font-medium">{w.name}</p><p className="text-xs text-muted">{w.mobile}</p></div>),
    },
    { key: 'course', header: 'Course', sort: w => w.course },
    { key: 'source', header: 'Source', sort: w => w.source },
    { key: 'counsellor', header: 'Counsellor', sort: w => w.counsellor },
    {
      key: 'followUpDate', header: 'Follow-up', sort: w => w.followUpDate,
      render: w => (
        <div className="flex items-center gap-2 whitespace-nowrap">
          {fmtDate(w.followUpDate)}
          {isOverdue(w) && <Badge tone="danger">Overdue</Badge>}
        </div>
      ),
    },
    {
      key: 'status', header: 'Status', sort: w => LEAD_STATUSES.indexOf(w.status),
      render: w => <Badge tone={leadTone[w.status]}>{w.status}</Badge>,
    },
    {
      key: 'actions', header: 'Actions',
      render: w => (
        <div className="flex gap-0.5">
          <IconBtn label={`View ${w.name}`} onClick={() => setViewing(w)}><Eye className="h-4 w-4" /></IconBtn>
          <IconBtn label={`Edit ${w.name}`} onClick={() => setEditing(w)}><Pencil className="h-4 w-4" /></IconBtn>
          <IconBtn label={`Delete ${w.name}`} onClick={() => setDeleting(w)}><Trash2 className="h-4 w-4 text-rose-600" /></IconBtn>
        </div>
      ),
    },
  ]

  if (error) return <EmptyState title="Enquiries could not load" hint={error} />

  return (
    <>
      <PageHeader
        title="Student walk-ins"
        subtitle="Track every enquiry from first contact to admission."
        actions={<Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> Add enquiry</Button>}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Total enquiries" value={stats.total} />
        <Stat label="Open leads" value={stats.open} />
        <Stat label="Interested" value={stats.interested} />
        <Stat label="Conversion rate" value={`${rate}%`} />
        <Stat label="Overdue follow-ups" value={stats.overdue} tone={stats.overdue ? 'text-rose-600' : ''} />
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <SearchBox value={f.q} onChange={set('q')} placeholder="Search name, mobile or email" />
        <FilterSelect label="All statuses" value={f.status} onChange={set('status')} options={LEAD_STATUSES} />
        <FilterSelect label="All courses" value={f.course} onChange={set('course')} options={COURSE_NAMES} />
        <FilterSelect label="All sources" value={f.source} onChange={set('source')} options={SOURCES} />
        <FilterSelect label="All counsellors" value={f.counsellor} onChange={set('counsellor')} options={counsellors} />
        <FilterSelect label="Any follow-up" value={f.follow} onChange={set('follow')} options={FOLLOW_OPTIONS} />
        {filtersOn && (
          <Button variant="ghost" onClick={() => setF({ q: '', status: '', course: '', source: '', counsellor: '', follow: '' })}>
            Clear filters
          </Button>
        )}
      </div>

      <DataTable rows={rows} columns={columns} loading={loading} emptyTitle="No enquiries match" />

      {/* Add / edit */}
      <Modal open={editing !== null} title={editing === 'new' ? 'Add enquiry' : 'Edit enquiry'} onClose={() => setEditing(null)}>
        {editing && (
          <WalkInForm
            key={editing === 'new' ? 'new' : editing.id}
            initial={editing === 'new' ? undefined : editing}
            counsellors={counsellors}
            onSave={save}
            onCancel={() => setEditing(null)}
          />
        )}
      </Modal>

      {/* Details drawer */}
      <Modal open={!!viewing} title="Enquiry details" side onClose={() => setViewing(null)}>
        {viewing && (
          <div className="space-y-5">
            <div>
              <h3 className="text-lg font-semibold">{viewing.name}</h3>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <Badge tone={leadTone[viewing.status]}>{viewing.status}</Badge>
                {isOverdue(viewing) && <Badge tone="danger">Follow-up overdue</Badge>}
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              {([
                ['Mobile', viewing.mobile], ['Email', viewing.email], ['Course', viewing.course],
                ['Qualification', viewing.qualification], ['Location', viewing.location], ['Source', viewing.source],
                ['Counsellor', viewing.counsellor], ['Enquiry date', fmtDate(viewing.enquiryDate)],
                ['Follow-up date', fmtDate(viewing.followUpDate)], ['Remarks', viewing.remarks],
              ] as [string, string][]).map(([k, v]) => (
                <div key={k} className={k === 'Remarks' ? 'col-span-2' : ''}>
                  <dt className="text-muted">{k}</dt>
                  <dd className="break-words font-medium">{v || '—'}</dd>
                </div>
              ))}
            </dl>

            <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-4">
              {viewing.status === 'Interested' && (
                <Button onClick={() => nav(`/registration?walkIn=${viewing.id}`)}>
                  <UserCheck className="h-4 w-4" /> Convert to student
                </Button>
              )}
              {NEXT[viewing.status] && (
                <Button variant="secondary" onClick={() => move(viewing, NEXT[viewing.status]!)}>
                  Move to {NEXT[viewing.status]}
                </Button>
              )}
              {!CLOSED.includes(viewing.status) && (
                <Button variant="ghost" onClick={() => move(viewing, 'Not Interested')}>Mark not interested</Button>
              )}
              {viewing.status === 'Not Interested' && (
                <Button variant="secondary" onClick={() => move(viewing, 'New')}>Reopen as new</Button>
              )}
              {viewing.status === 'Admission' && (
                <p className="text-sm text-muted">This enquiry has been converted to a student.</p>
              )}
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => { setEditing(viewing); setViewing(null) }}>Edit</Button>
              <Button variant="ghost" onClick={() => setDeleting(viewing)}>Delete</Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        message={`Delete the enquiry from ${deleting?.name ?? ''}? This cannot be undone.`}
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />
    </>
  )
}