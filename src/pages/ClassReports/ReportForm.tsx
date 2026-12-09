import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { classReportService } from '../../services/classReportService'
import { saveBatchAttendance, type AttendanceStatus } from '../../services/attendanceService'
import { useToast } from '../../components/common/Toast'
import { Button, Card } from '../../components/common/ui'
import { Input, Select, Textarea } from '../../components/common/Field'
import { ACTIVE, OPTIONS } from '../Attendance/attendanceUi'
import { RATING_LABELS, TASK_STATUSES } from '../../utils/constants'
import { fmtDate, today } from '../../utils/format'
import type { Batch, Employee, Student } from '../../types'
import type { AttendanceRecord, ClassReport, TaskStatus } from '../../types/records'

const schema = z
  .object({
    date: z.string().min(1, 'Pick the class date').refine(d => d <= today(), 'The date cannot be in the future'),
    batchId: z.string().min(1, 'Select a batch'),
    trainerId: z.string().min(1, 'Select the trainer who took the class'),
    topic: z.string().trim().min(3, 'Enter the topic'),
    module: z.string().trim().min(2, 'Enter the module'),
    description: z.string().trim().min(10, 'Describe what was covered (at least 10 characters)'),
    tasksGiven: z.string().trim(),
    taskStatus: z.string(),
    remarks: z.string().trim(),
    nextClassPlan: z.string().trim().min(3, 'Enter the plan for the next class'),
  })
  .refine(v => !v.tasksGiven || (TASK_STATUSES as readonly string[]).includes(v.taskStatus), {
    path: ['taskStatus'],
    message: 'Select the status of the task',
  })
type Values = z.infer<typeof schema>

interface Props {
  report?: ClassReport
  reports: ClassReport[]
  batches: Batch[]
  trainers: Employee[]
  students: Student[]
  attendance: AttendanceRecord[]
  prefill?: { batchId: string; date: string }
}

function Block({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <Card>
      <h2 className="text-sm font-semibold">{title}</h2>
      {hint && <p className="mb-3 text-xs text-muted">{hint}</p>}
      <div className={`grid gap-4 sm:grid-cols-2 ${hint ? '' : 'mt-3'}`}>{children}</div>
    </Card>
  )
}

export default function ReportForm({ report, reports, batches, trainers, students, attendance, prefill }: Props) {
  const nav = useNavigate()
  const toast = useToast()
  const [att, setAtt] = useState<Record<string, AttendanceStatus>>({})
  const [rate, setRate] = useState<Record<string, number>>({})
  const [studentError, setStudentError] = useState('')

  const startBatch = report?.batchId ?? prefill?.batchId ?? ''
  const {
    register, handleSubmit, watch, setValue, setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: report
      ? { ...report, taskStatus: report.taskStatus }
      : {
          date: prefill?.date ?? today(), batchId: startBatch,
          trainerId: batches.find(b => b.id === startBatch)?.trainerId ?? '',
          topic: '', module: '', description: '', tasksGiven: '', taskStatus: '', remarks: '', nextClassPlan: '',
        },
  })

  const batchId = watch('batchId')
  const date = watch('date')
  const tasksGiven = watch('tasksGiven')
  const batch = batches.find(b => b.id === batchId)

  const roster = batch ? students.filter(s => s.batchId === batch.id && s.status === 'Active' && s.joiningDate <= date) : []
  const savedAtt = new Map(attendance.filter(a => a.batchId === batchId && a.date === date).map(a => [a.studentId, a.status]))
  const savedRate = new Map((report && report.batchId === batchId ? report.performance : []).map(p => [p.studentId, p.rating]))
  const attOf = (id: string) => att[id] ?? savedAtt.get(id)
  const rateOf = (id: string) => rate[id] ?? savedRate.get(id)

  const resetStudents = () => {
    setAtt({})
    setRate({})
    setStudentError('')
  }

  const onSubmit = async (v: Values) => {
    if (reports.some(r => r.id !== report?.id && r.batchId === v.batchId && r.date === v.date)) {
      setError('date', { message: 'A report already exists for this batch on this date' })
      return
    }
    if (roster.length === 0) return setStudentError('This batch has no active students for the selected date.')
    const unmarked = roster.filter(s => !attOf(s.id)).length
    if (unmarked) return setStudentError(`Mark attendance for ${unmarked} more student(s).`)
    const unrated = roster.filter(s => attOf(s.id) === 'Present' && !rateOf(s.id)).length
    if (unrated) return setStudentError(`Rate the ${unrated} student(s) who attended.`)
    setStudentError('')

    const data: Omit<ClassReport, 'id'> = {
      ...v,
      taskStatus: v.tasksGiven ? (v.taskStatus as TaskStatus) : '',
      performance: roster.filter(s => attOf(s.id) === 'Present').map(s => ({ studentId: s.id, rating: rateOf(s.id)! })),
    }
    try {
      // Attendance first, so a failure can never leave a report without its attendance
      await saveBatchAttendance(v.batchId, v.date, roster.map(s => ({ studentId: s.id, status: attOf(s.id)! })))
      let id = report?.id
      if (report) await classReportService.update(report.id, data)
      else id = (await classReportService.create(data)).id
      toast(report ? 'Class report updated' : 'Class report saved')
      nav(`/class-reports/${id}`)
    } catch {
      toast('Could not save the report. Try again.', false)
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <Block title="Class details">
        {report ? (
          <p className="text-sm sm:col-span-2">
            <b>{batch?.name ?? report.batchId}</b> · {fmtDate(report.date)}
            <span className="text-muted"> (the batch and date of a report cannot be changed)</span>
          </p>
        ) : (
          <>
            <Select
              label="Batch"
              options={batches.map(b => ({ value: b.id, label: `${b.name} (${b.id})` }))}
              {...register('batchId', {
                onChange: (e: { target: { value: string } }) => {
                  const b = batches.find(x => x.id === e.target.value)
                  if (b) setValue('trainerId', b.trainerId)
                  resetStudents()
                },
              })}
              error={errors.batchId?.message}
            />
            <Input label="Class date" type="date" max={today()} {...register('date', { onChange: resetStudents })} error={errors.date?.message} />
          </>
        )}
        <Select label="Trainer" options={trainers.map(t => ({ value: t.id, label: t.name }))} {...register('trainerId')} error={errors.trainerId?.message} />
        <Input label="Module" placeholder="e.g. Module 7: React Fundamentals" {...register('module')} error={errors.module?.message} />
        <div className="sm:col-span-2">
          <Input label="Topic" {...register('topic')} error={errors.topic?.message} />
        </div>
      </Block>

      <Block title="What was covered">
        <div className="sm:col-span-2">
          <Textarea label="Description" {...register('description')} error={errors.description?.message} />
        </div>
        <div className="sm:col-span-2">
          <Textarea label="Tasks given (leave empty if none)" {...register('tasksGiven')} error={errors.tasksGiven?.message} />
        </div>
        {tasksGiven.trim() && (
          <Select label="Task status" options={TASK_STATUSES} {...register('taskStatus')} error={errors.taskStatus?.message} />
        )}
      </Block>

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Student attendance and performance</h2>
            <p className="text-xs text-muted">
              Rating scale: {[1, 2, 3, 4, 5].map(n => `${n} ${RATING_LABELS[n]}`).join(' · ')}. Only students who attended are rated.
            </p>
          </div>
          {roster.length > 0 && (
            <Button type="button" variant="secondary" onClick={() => setAtt(Object.fromEntries(roster.map(s => [s.id, 'Present' as AttendanceStatus])))}>
              Mark all present
            </Button>
          )}
        </div>
        {studentError && <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{studentError}</p>}
        {!batch ? (
          <p className="mt-4 text-sm text-muted">Choose a batch to list its students.</p>
        ) : roster.length === 0 ? (
          <p className="mt-4 text-sm text-muted">No active students had joined this batch by the selected date.</p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-100">
            {roster.map(s => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{s.name}</p>
                  <p className="text-xs text-muted">{s.id}</p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <div role="group" aria-label={`Attendance for ${s.name}`} className="flex gap-1.5">
                    {OPTIONS.map(opt => {
                      const on = attOf(s.id) === opt
                      return (
                        <button
                          key={opt} type="button" aria-pressed={on}
                          onClick={() => setAtt(d => ({ ...d, [s.id]: opt }))}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${on ? ACTIVE[opt] : 'border-slate-300 text-muted hover:bg-slate-50'}`}
                        >
                          {opt}
                        </button>
                      )
                    })}
                  </div>
                  {attOf(s.id) === 'Present' ? (
                    <select
                      aria-label={`Rating for ${s.name}`}
                      value={rateOf(s.id) ?? ''}
                      onChange={e => setRate(r => ({ ...r, [s.id]: Number(e.target.value) }))}
                      className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                    >
                      <option value="">Rate…</option>
                      {[1, 2, 3, 4, 5].map(n => (
                        <option key={n} value={n}>{n} · {RATING_LABELS[n]}</option>
                      ))}
                    </select>
                  ) : (
                    <span className="w-32 text-xs text-muted">Not rated</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Block title="Remarks and next class">
        <div className="sm:col-span-2">
          <Textarea label="Remarks (optional)" {...register('remarks')} error={errors.remarks?.message} />
        </div>
        <div className="sm:col-span-2">
          <Textarea label="Next class plan" {...register('nextClassPlan')} error={errors.nextClassPlan?.message} />
        </div>
      </Block>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={() => nav(report ? `/class-reports/${report.id}` : '/class-reports')}>Cancel</Button>
        <Button type="submit" disabled={isSubmitting}>{report ? 'Save changes' : 'Save report'}</Button>
      </div>
    </form>
  )
}