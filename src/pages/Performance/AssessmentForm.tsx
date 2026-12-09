import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '../../components/common/ui'
import { Input, Select, Textarea } from '../../components/common/Field'
import { RATING_LABELS, TRAINER_PARAMS } from '../../utils/constants'
import { fmtScore, overallScore, pctToScore, scoreLabel } from '../../utils/derive'
import { today } from '../../utils/format'
import type { Employee, Student } from '../../types'
import type { Assessment } from '../../types/records'

const rating = (msg: string) => z.number({ message: msg }).int(msg).min(1, msg).max(5, msg)

const schema = z.object({
  date: z.string().min(1, 'Pick the assessment date').refine(d => d <= today(), 'The date cannot be in the future'),
  trainerId: z.string().min(1, 'Select the assessing trainer'),
  technical: rating('Rate technical knowledge (1 to 5)'),
  practical: rating('Rate practical skills (1 to 5)'),
  communication: rating('Rate communication (1 to 5)'),
  behaviour: rating('Rate behaviour (1 to 5)'),
  remarks: z.string().trim(),
})
export type AssessmentValues = z.infer<typeof schema>

interface Props {
  student: Student
  assessment?: Assessment
  trainers: Employee[]
  defaultTrainerId: string
  otherDates: string[]
  attendancePct: number | null // live value for a new assessment, stored value when editing
  taskPct: number | null
  onSave: (v: AssessmentValues) => Promise<void>
  onCancel: () => void
}

const ratingOptions = [1, 2, 3, 4, 5].map(n => ({ value: String(n), label: `${n} · ${RATING_LABELS[n]}` }))
const toNumber = { setValueAs: (v: string) => (v === '' || v === undefined ? undefined : Number(v)) }

export default function AssessmentForm({ student, assessment, trainers, defaultTrainerId, otherDates, attendancePct, taskPct, onSave, onCancel }: Props) {
  const {
    register, handleSubmit, watch, setError,
    formState: { errors, isSubmitting },
  } = useForm<AssessmentValues>({
    resolver: zodResolver(schema),
    defaultValues: assessment
      ? { date: assessment.date, trainerId: assessment.trainerId, technical: assessment.technical, practical: assessment.practical, communication: assessment.communication, behaviour: assessment.behaviour, remarks: assessment.remarks }
      : { date: today(), trainerId: defaultTrainerId, remarks: '' },
  })

  const [t, p, c, b] = [watch('technical'), watch('practical'), watch('communication'), watch('behaviour')]
  const ready = [t, p, c, b].every(x => typeof x === 'number' && x >= 1)
  const overall = ready ? overallScore({ technical: t, practical: p, communication: c, behaviour: b, attendancePct, taskPct }) : null

  const submit = async (v: AssessmentValues) => {
    if (otherDates.includes(v.date)) {
      setError('date', { message: 'This student already has an assessment on this date' })
      return
    }
    await onSave(v)
  }

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="grid gap-4 sm:grid-cols-2">
      <p className="text-sm sm:col-span-2">Assessing <b>{student.name}</b> <span className="text-muted">({student.id} · {student.batchId})</span></p>
      <Input label="Assessment date" type="date" max={today()} {...register('date')} error={errors.date?.message} />
      <Select label="Assessed by" options={trainers.map(x => ({ value: x.id, label: x.name }))} {...register('trainerId')} error={errors.trainerId?.message} />

      {TRAINER_PARAMS.map(param => (
        <Select
          key={param.key}
          label={param.label}
          options={ratingOptions}
          placeholder="Rate…"
          {...register(param.key, toNumber)}
          error={errors[param.key]?.message}
        />
      ))}

      <div className="rounded-lg bg-slate-50 p-3 text-sm sm:col-span-2">
        <p className="mb-1 font-medium">Calculated automatically</p>
        <ul className="space-y-0.5 text-muted">
          <li>
            Attendance: {attendancePct === null ? 'no classes marked yet, left out of the overall' : `${attendancePct}% → ${fmtScore(pctToScore(attendancePct))} / 5`}
          </li>
          <li>
            Task completion: {taskPct === null ? 'no tasks assigned yet, left out of the overall' : `${taskPct}% → ${fmtScore(pctToScore(taskPct))} / 5`}
          </li>
        </ul>
        <p className="mt-2">
          Overall performance:{' '}
          {overall === null ? <span className="text-muted">appears once the four ratings are chosen</span> : <b>{fmtScore(overall)} / 5 · {scoreLabel(overall)}</b>}
        </p>
      </div>

      <div className="sm:col-span-2">
        <Textarea label="Trainer remarks" {...register('remarks')} error={errors.remarks?.message} />
      </div>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={isSubmitting}>{assessment ? 'Save changes' : 'Save assessment'}</Button>
      </div>
    </form>
  )
}