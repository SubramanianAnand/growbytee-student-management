import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '../../components/common/ui'
import { Input, Select } from '../../components/common/Field'
import { BATCH_STATUSES, COURSE_NAMES, WEEK_DAYS } from '../../utils/constants'
import type { Batch } from '../../types'

const schema = z
  .object({
    course: z.string().min(1, 'Select a course'),
    name: z.string().trim().min(3, 'Enter the batch name'),
    startDate: z.string().min(1, 'Pick the start date'),
    endDate: z.string().min(1, 'Pick the end date'),
    startTime: z.string().min(1, 'Pick the start time'),
    endTime: z.string().min(1, 'Pick the end time'),
    days: z.array(z.enum(WEEK_DAYS)).min(1, 'Select at least one class day'),
    trainerId: z.string().min(1, 'Select a trainer'),
    capacity: z.number({ message: 'Enter the batch capacity' }).int('Use a whole number').min(1, 'Capacity must be at least 1').max(100, 'Capacity cannot be more than 100'),
    status: z.enum(BATCH_STATUSES, { message: 'Select a status' }),
  })
  .refine(v => v.endDate > v.startDate, { path: ['endDate'], message: 'End date must be after the start date' })
  .refine(v => v.endTime > v.startTime, { path: ['endTime'], message: 'End time must be after the start time' })

export type BatchValues = z.infer<typeof schema>

interface Props {
  batch?: Batch
  batches: Batch[]
  trainers: { value: string; label: string }[]
  enrolledTotal: number // every student linked to this batch
  seatsUsed: number // active students only
  onSave: (v: BatchValues) => Promise<void>
  onCancel: () => void
}

const timeOf = (timing: string) => timing.split(' - ')

export default function BatchForm({ batch, batches, trainers, enrolledTotal, seatsUsed, onSave, onCancel }: Props) {
  const {
    register, handleSubmit, setError,
    formState: { errors, isSubmitting },
  } = useForm<BatchValues>({
    resolver: zodResolver(schema),
    defaultValues: batch
      ? {
          course: batch.course, name: batch.name, startDate: batch.startDate, endDate: batch.endDate,
          startTime: timeOf(batch.timing)[0], endTime: timeOf(batch.timing)[1],
          days: batch.days as BatchValues['days'], trainerId: batch.trainerId, capacity: batch.capacity, status: batch.status,
        }
      : { course: '', name: '', startDate: '', endDate: '', startTime: '', endTime: '', days: [], trainerId: '', capacity: 20, status: 'Upcoming' },
  })

  const submit = async (v: BatchValues) => {
    if (batch && v.course !== batch.course && enrolledTotal > 0) {
      setError('course', { message: `The course cannot change while ${enrolledTotal} student(s) are enrolled` })
      return
    }
    if (v.capacity < seatsUsed) {
      setError('capacity', { message: `${seatsUsed} active students are already in this batch` })
      return
    }
    // Trainer clash: same trainer, shared class day, overlapping time, other batch not completed
    const clash = batches.find(b => {
      if (b.id === batch?.id || b.trainerId !== v.trainerId || b.status === 'Completed') return false
      const [bs, be] = timeOf(b.timing)
      return b.days.some(d => (v.days as string[]).includes(d)) && v.startTime < be && bs < v.endTime
    })
    if (clash) {
      setError('trainerId', { message: `This trainer already teaches ${clash.name} (${clash.days.join(', ')}, ${clash.timing})` })
      return
    }
    await onSave(v)
  }

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="grid gap-4 sm:grid-cols-2">
      <Select label="Course" options={COURSE_NAMES} {...register('course')} error={errors.course?.message} />
      <Input label="Batch name" {...register('name')} error={errors.name?.message} />
      <Input label="Start date" type="date" {...register('startDate')} error={errors.startDate?.message} />
      <Input label="End date" type="date" {...register('endDate')} error={errors.endDate?.message} />
      <Input label="Class start time" type="time" {...register('startTime')} error={errors.startTime?.message} />
      <Input label="Class end time" type="time" {...register('endTime')} error={errors.endTime?.message} />

      <fieldset className="sm:col-span-2">
        <legend className="text-sm font-medium">Class days</legend>
        <div className="mt-1 flex flex-wrap gap-2">
          {WEEK_DAYS.map(d => (
            <label key={d} className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand-soft has-[:checked]:text-brand">
              <input type="checkbox" value={d} {...register('days')} className="sr-only" />
              {d}
            </label>
          ))}
        </div>
        {errors.days && <span role="alert" className="mt-1 block text-xs text-rose-600">{errors.days.message}</span>}
      </fieldset>

      <Select label="Trainer" options={trainers} {...register('trainerId')} error={errors.trainerId?.message} />
      <Input label="Capacity (seats)" type="number" min={1} step={1} {...register('capacity', { valueAsNumber: true })} error={errors.capacity?.message} />
      <Select label="Status" options={BATCH_STATUSES} {...register('status')} error={errors.status?.message} />
      <div className="flex items-end justify-end gap-2 sm:col-span-2">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={isSubmitting}>{batch ? 'Save changes' : 'Create batch'}</Button>
      </div>
    </form>
  )
}