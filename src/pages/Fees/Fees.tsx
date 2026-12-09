import { useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Eye, Pencil, Plus, Wallet } from 'lucide-react'
import { feeService } from '../../services/feeService'
import { studentService } from '../../services/studentService'
import { useLoad } from '../../hooks/useLoad'
import { useToast } from '../../components/common/Toast'
import { Badge, Button, Card, EmptyState, Modal, PageHeader } from '../../components/common/ui'
import { DataTable, type Column } from '../../components/common/DataTable'
import { FilterSelect, SearchBox } from '../../components/common/Field'
import { COURSES, COURSE_NAMES, PAYMENT_MODES, feeTone } from '../../utils/constants'
import { feeStatus, feeTotals, type FeeStatus } from '../../utils/derive'
import { fmtDate, inr, today } from '../../utils/format'
import type { Student } from '../../types'
import type { Fee } from '../../types/records'
import FeeForm, { type FeeValues } from './FeeForm'
import PaymentForm, { type PaymentValues } from './PaymentForm'

const load = () => Promise.all([feeService.getAll(), studentService.getAll()])

interface Row extends Fee {
  student: Student
  finalFee: number
  paid: number
  pending: number
  status: FeeStatus
}

const DUE_OPTIONS = [
  { value: 'overdue', label: 'Overdue payments' },
  { value: 'week', label: 'Due in 7 days' },
]

function Stat({ label, value, tone }: { label: string; value: ReactNode; tone?: string }) {
  return (
    <Card className="!p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${tone ?? ''}`}>{value}</p>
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

export default function Fees() {
  const toast = useToast()
  const [params] = useSearchParams()
  const { data, loading, error, reload } = useLoad<[Fee[], Student[]]>(load, [[], []])
  const [fees, students] = data

  const studentById = useMemo(() => new Map(students.map(s => [s.id, s])), [students])

  const rows: Row[] = useMemo(
    () =>
      fees
        .filter(f => studentById.has(f.studentId))
        .map(f => ({ ...f, ...feeTotals(f), student: studentById.get(f.studentId)!, status: feeStatus(f) })),
    [fees, studentById],
  )

  const [f, setF] = useState({ q: params.get('student') ?? '', status: '', course: '', mode: '', due: '' })
  const set = (k: keyof typeof f) => (v: string) => setF(s => ({ ...s, [k]: v }))
  const filtersOn = Object.values(f).some(Boolean)

  const [editing, setEditing] = useState<'new' | string | null>(null)
  const [recordingId, setRecordingId] = useState<string | null>(null)
  const [historyId, setHistoryId] = useState<string | null>(null)
  const editingRow = rows.find(r => r.id === editing)
  const recording = rows.find(r => r.id === recordingId)
  const history = rows.find(r => r.id === historyId)

  const withoutFee = students.filter(s => !fees.some(x => x.studentId === s.id))

  const filtered = useMemo(() => {
    const q = f.q.trim().toLowerCase()
    const t = today()
    const week = new Date(Date.now() + 7 * 864e5).toLocaleDateString('en-CA')
    return rows.filter(
      r =>
        (!q || r.student.name.toLowerCase().includes(q) || r.student.id.toLowerCase().includes(q)) &&
        (!f.status || r.status === f.status) &&
        (!f.course || r.student.course === f.course) &&
        (!f.mode || r.payments.some(p => p.mode === f.mode)) &&
        (!f.due ||
          (r.pending > 0 &&
            !!r.nextPaymentDate &&
            (f.due === 'overdue' ? r.nextPaymentDate < t : r.nextPaymentDate >= t && r.nextPaymentDate <= week))),
    )
  }, [rows, f])

  const totals = rows.reduce((a, r) => ({ final: a.final + r.finalFee, paid: a.paid + r.paid, pending: a.pending + r.pending }), { final: 0, paid: 0, pending: 0 })
  const overdueCount = rows.filter(r => r.pending > 0 && r.nextPaymentDate && r.nextPaymentDate < today()).length

  const saveFee = async (v: FeeValues) => {
    try {
      if (editing === 'new') {
        await feeService.create({ studentId: v.studentId, courseFee: v.courseFee, discount: v.discount, nextPaymentDate: v.nextPaymentDate, payments: [] })
        toast('Fee record created')
      } else if (editing) {
        await feeService.update(editing, { courseFee: v.courseFee, discount: v.discount, nextPaymentDate: v.nextPaymentDate })
        toast('Fee record updated')
      }
      setEditing(null)
      await reload()
    } catch {
      toast('Could not save the fee record. Try again.', false)
    }
  }

  const savePayment = async (v: PaymentValues) => {
    if (!recording) return
    const remaining = recording.pending - v.amount
    try {
      await feeService.update(recording.id, {
        payments: [...recording.payments, { date: v.date, amount: v.amount, mode: v.mode, remarks: v.remarks }],
        nextPaymentDate: remaining > 0 ? v.nextPaymentDate : '',
      })
      toast(`Payment of ${inr(v.amount)} recorded${remaining === 0 ? '. Fee fully paid.' : ''}`)
      setRecordingId(null)
      await reload()
    } catch {
      toast('Could not record the payment. Try again.', false)
    }
  }

  const columns: Column<Row>[] = [
    {
      key: 'student', header: 'Student', sort: r => r.student.name.toLowerCase(),
      render: r => (<div><p className="font-medium">{r.student.name}</p><p className="text-xs text-muted">{r.student.id}</p></div>),
    },
    { key: 'course', header: 'Course', sort: r => r.student.course, render: r => r.student.course },
    { key: 'courseFee', header: 'Course fee', sort: r => r.courseFee, render: r => inr(r.courseFee), className: 'whitespace-nowrap' },
    { key: 'discount', header: 'Discount', sort: r => r.discount, render: r => inr(r.discount), className: 'whitespace-nowrap' },
    { key: 'finalFee', header: 'Final fee', sort: r => r.finalFee, render: r => <span className="font-medium">{inr(r.finalFee)}</span>, className: 'whitespace-nowrap' },
    { key: 'paid', header: 'Paid', sort: r => r.paid, render: r => inr(r.paid), className: 'whitespace-nowrap' },
    {
      key: 'pending', header: 'Pending', sort: r => r.pending, className: 'whitespace-nowrap',
      render: r => <span className={r.pending > 0 ? 'font-medium text-amber-700' : ''}>{inr(r.pending)}</span>,
    },
    {
      key: 'next', header: 'Next payment', sort: r => r.nextPaymentDate || '9999',
      render: r =>
        r.pending > 0 && r.nextPaymentDate ? (
          <div className="flex items-center gap-2 whitespace-nowrap">
            {fmtDate(r.nextPaymentDate)}
            {r.nextPaymentDate < today() && <Badge tone="danger">Overdue</Badge>}
          </div>
        ) : (
          '—'
        ),
    },
    { key: 'status', header: 'Status', sort: r => r.status, render: r => <Badge tone={feeTone[r.status]}>{r.status}</Badge> },
    {
      key: 'actions', header: 'Actions',
      render: r => (
        <div className="flex gap-0.5">
          <IconBtn label={`Record payment for ${r.student.name}`} disabled={r.pending === 0} onClick={() => setRecordingId(r.id)}><Wallet className="h-4 w-4" /></IconBtn>
          <IconBtn label={`Payment history of ${r.student.name}`} onClick={() => setHistoryId(r.id)}><Eye className="h-4 w-4" /></IconBtn>
          <IconBtn label={`Edit fee of ${r.student.name}`} onClick={() => setEditing(r.id)}><Pencil className="h-4 w-4" /></IconBtn>
        </div>
      ),
    },
  ]

  if (error) return <EmptyState title="Fees could not load" hint={error} />

  return (
    <>
      <PageHeader
        title="Admission & fees"
        subtitle="Fee records, payments and outstanding balances."
        actions={<Button onClick={() => setEditing('new')} disabled={withoutFee.length === 0}><Plus className="h-4 w-4" /> Add fee record</Button>}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total final fees" value={inr(totals.final)} />
        <Stat label="Collected" value={inr(totals.paid)} tone="text-emerald-700" />
        <Stat label="Outstanding" value={inr(totals.pending)} tone={totals.pending ? 'text-amber-700' : ''} />
        <Stat label="Overdue payments" value={overdueCount} tone={overdueCount ? 'text-rose-600' : ''} />
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <SearchBox value={f.q} onChange={set('q')} placeholder="Search student name or ID" />
        <FilterSelect label="All statuses" value={f.status} onChange={set('status')} options={['Paid', 'Partial', 'Pending']} />
        <FilterSelect label="All courses" value={f.course} onChange={set('course')} options={COURSE_NAMES} />
        <FilterSelect label="Any payment mode" value={f.mode} onChange={set('mode')} options={PAYMENT_MODES} />
        <FilterSelect label="Any due date" value={f.due} onChange={set('due')} options={DUE_OPTIONS} />
        {filtersOn && <Button variant="ghost" onClick={() => setF({ q: '', status: '', course: '', mode: '', due: '' })}>Clear filters</Button>}
      </div>

      <DataTable rows={filtered} columns={columns} loading={loading} emptyTitle="No fee records match" />

      {/* Create / edit the fee record */}
      <Modal open={editing !== null} title={editing === 'new' ? 'Add fee record' : 'Edit fee record'} onClose={() => setEditing(null)}>
        {editing && (editing === 'new' || editingRow) && (
          <FeeForm
            key={editing}
            options={withoutFee.map(s => ({ value: s.id, label: `${s.name} (${s.id})` }))}
            fee={editingRow}
            studentName={editingRow?.student.name}
            paid={editingRow?.paid ?? 0}
            courseFeeFor={id => COURSES[studentById.get(id)?.course ?? '']?.fee ?? 0}
            onSave={saveFee}
            onCancel={() => setEditing(null)}
          />
        )}
      </Modal>

      {/* Record a payment */}
      <Modal open={!!recording} title={recording ? `Record payment: ${recording.student.name}` : 'Record payment'} onClose={() => setRecordingId(null)}>
        {recording && (
          <PaymentForm key={recording.id} pending={recording.pending} nextPaymentDate={recording.nextPaymentDate} onSave={savePayment} onCancel={() => setRecordingId(null)} />
        )}
      </Modal>

      {/* Payment history */}
      <Modal open={!!history} title="Payment history" side onClose={() => setHistoryId(null)}>
        {history && (
          <div className="space-y-5">
            <div>
              <h3 className="text-lg font-semibold">{history.student.name}</h3>
              <p className="text-sm text-muted">{history.student.id} · {history.student.course}</p>
              <div className="mt-2"><Badge tone={feeTone[history.status]}>{history.status}</Badge></div>
            </div>
            <div className="grid grid-cols-3 gap-3 text-sm">
              <div><p className="text-muted">Final fee</p><p className="font-semibold">{inr(history.finalFee)}</p></div>
              <div><p className="text-muted">Paid</p><p className="font-semibold text-emerald-700">{inr(history.paid)}</p></div>
              <div><p className="text-muted">Pending</p><p className="font-semibold text-amber-700">{inr(history.pending)}</p></div>
            </div>
            <p className="text-xs text-muted">
              {inr(history.finalFee)} = {inr(history.courseFee)} course fee − {inr(history.discount)} discount
            </p>
            {history.pending > 0 && history.nextPaymentDate && (
              <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Next payment due on {fmtDate(history.nextPaymentDate)}.</p>
            )}
            {history.payments.length === 0 ? (
              <EmptyState title="No payments yet" hint="Record the first payment to start the history." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {[...history.payments].sort((a, b) => b.date.localeCompare(a.date)).map((p, i) => (
                  <li key={`${p.date}-${i}`} className="flex items-start justify-between gap-3 py-3 text-sm">
                    <div>
                      <p className="font-medium">{inr(p.amount)} <span className="font-normal text-muted">· {p.mode}</span></p>
                      {p.remarks && <p className="text-xs text-muted">{p.remarks}</p>}
                    </div>
                    <span className="shrink-0 text-xs text-muted">{fmtDate(p.date)}</span>
                  </li>
                ))}
              </ul>
            )}
            {history.pending > 0 && (
              <Button onClick={() => { setRecordingId(history.id); setHistoryId(null) }}>
                <Wallet className="h-4 w-4" /> Record payment
              </Button>
            )}
          </div>
        )}
      </Modal>
    </>
  )
}