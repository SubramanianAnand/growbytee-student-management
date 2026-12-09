import { useState } from 'react'
import { useToast } from '../../components/common/Toast'
import { Badge, Button, Card, EmptyState } from '../../components/common/ui'
import { inputCls } from '../../components/common/Field'
import { saveBatchAttendance, type AttendanceStatus } from '../../services/attendanceService'
import { fmtDate, today } from '../../utils/format'
import type { Batch, Student } from '../../types'
import type { AttendanceRecord } from '../../types/records'
import { ACTIVE, OPTIONS } from './attendanceUi'

export interface Session {
  batchId: string
  date: string
}

interface Props {
  batches: Batch[]
  students: Student[]
  records: AttendanceRecord[]
  session: Session
  onSession: (s: Session) => void
  onSaved: () => Promise<void>
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export default function MarkAttendance({ batches, students, records, session, onSession, onSaved }: Props) {
  const toast = useToast()
  const [draft, setDraft] = useState<Record<string, AttendanceStatus>>({})
  const [saving, setSaving] = useState(false)

  const batch = batches.find(b => b.id === session.batchId)
  // Active students who had already joined on the selected date
  const roster = batch ? students.filter(s => s.batchId === batch.id && s.status === 'Active' && s.joiningDate <= session.date) : []
  const saved = new Map(records.filter(r => r.batchId === session.batchId && r.date === session.date).map(r => [r.studentId, r.status]))
  const statusOf = (id: string) => draft[id] ?? saved.get(id)

  const marked = roster.filter(s => statusOf(s.id)).length
  const count = (st: AttendanceStatus) => roster.filter(s => statusOf(s.id) === st).length
  const editing = saved.size > 0

  const weekday = session.date ? DAY_NAMES[new Date(session.date).getUTCDay()] : ''
  const offDay = !!batch && !!session.date && !batch.days.includes(weekday)
  const outside = !!batch && !!session.date && (session.date < batch.startDate || session.date > batch.endDate)

  const change = (s: Session) => {
    setDraft({})
    onSession(s)
  }

  const save = async () => {
    if (!batch || !session.date) return
    if (session.date > today()) return toast('Attendance cannot be marked for a future date.', false)
    if (marked < roster.length) return toast('Mark every student before saving.', false)
    setSaving(true)
    try {
      await saveBatchAttendance(batch.id, session.date, roster.map(s => ({ studentId: s.id, status: statusOf(s.id)! })))
      toast(editing ? 'Attendance updated' : 'Attendance saved')
      setDraft({})
      await onSaved()
    } catch {
      toast('Could not save attendance. Try again.', false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block text-sm font-medium sm:col-span-2">
            Batch
            <select value={session.batchId} onChange={e => change({ ...session, batchId: e.target.value })} className={inputCls}>
              <option value="">Select a batch</option>
              {batches.map(b => (
                <option key={b.id} value={b.id}>{b.name} ({b.id})</option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium">
            Class date
            <input type="date" max={today()} value={session.date} onChange={e => change({ ...session, date: e.target.value })} className={inputCls} />
          </label>
        </div>
        {offDay && (
          <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            {batch?.name} does not normally meet on {weekday} (class days: {batch?.days.join(', ')}). You can still mark this date.
          </p>
        )}
        {outside && (
          <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            This date is outside the batch dates ({fmtDate(batch!.startDate)} to {fmtDate(batch!.endDate)}).
          </p>
        )}
      </Card>

      {!batch || !session.date ? (
        <Card><EmptyState title="Choose a batch and a date" hint="The students in that batch will be listed here to mark." /></Card>
      ) : roster.length === 0 ? (
        <Card><EmptyState title="No active students for this class" hint="Only active students who had joined by this date are listed." /></Card>
      ) : (
        <Card>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Badge tone="neutral">{marked} of {roster.length} marked</Badge>
              <Badge tone="success">{count('Present')} present</Badge>
              <Badge tone="danger">{count('Absent')} absent</Badge>
              <Badge tone="warning">{count('Leave')} leave</Badge>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setDraft(Object.fromEntries(roster.map(s => [s.id, 'Present' as AttendanceStatus])))}>
                Mark all present
              </Button>
              <Button variant="ghost" onClick={() => setDraft({})}>Reset</Button>
            </div>
          </div>

          <ul className="divide-y divide-slate-100">
            {roster.map(s => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{s.name}</p>
                  <p className="text-xs text-muted">{s.id}</p>
                </div>
                <div role="group" aria-label={`Attendance for ${s.name}`} className="flex gap-1.5">
                  {OPTIONS.map(opt => {
                    const on = statusOf(s.id) === opt
                    return (
                      <button
                        key={opt}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setDraft(d => ({ ...d, [s.id]: opt }))}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${on ? ACTIVE[opt] : 'border-slate-300 text-muted hover:bg-slate-50'}`}
                      >
                        {opt}
                      </button>
                    )
                  })}
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex justify-end">
            <Button onClick={save} disabled={saving}>{editing ? 'Update attendance' : 'Save attendance'}</Button>
          </div>
        </Card>
      )}
    </div>
  )
}