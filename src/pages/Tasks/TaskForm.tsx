import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '../../components/common/ui'
import { Input, Select, Textarea } from '../../components/common/Field'
import { PRIORITIES, TASK_STATUSES } from '../../utils/constants'
import { today } from '../../utils/format'
import type { Batch, Employee, Student } from '../../types'
import type { Task } from '../../types/records'

const schema = z
  .object({
    assignTo: z.enum(['Student', 'Batch']),
    studentId: z.string(),
    batchId: z.string(),
    title: z.string().trim().min(3, 'Enter the task title'),
    description: z.string().trim().min(5, 'Describe the task'),
    assignedDate: z.string().min(1, 'Pick the assigned date'),
    dueDate: z.string().min(1, 'Pick the due date'),
    priority: z.enum(PRIORITIES, { message: 'Select a priority' }),
    status: z.enum(TASK_STATUSES),
    trainerId: z.string().min(1, 'Select the trainer'),
    trainerRemarks: z.string().trim(),
    applyToGroup: z.boolean(),
  })
  .refine(v => v.dueDate >= v.assignedDate, { path: ['dueDate'], message: 'The due date cannot be before the assigned date' })
  .refine(v => v.assignTo !== 'Student' || !!v.studentId, { path: ['studentId'], message: 'Select a student' })
  .refine(v => v.assignTo !== 'Batch' || !!v.batchId, { path: ['batchId'], message: 'Select a batch' })

export type TaskValues = z.infer<typeof schema>

interface Props {
  task?: Task
  students: Student[]
  batches: Batch[]
  trainers: Employee[]
  groupSize: number // how many tasks share this task's groupId (including itself)
  onSave: (v: TaskValues) => Promise<void>
  onCancel: () => void
}

export default function TaskForm({ task, students, batches, trainers, groupSize, onSave, onCancel }: Props) {
  const {
    register, handleSubmit, watch, setValue,
    formState: { errors, isSubmitting },
  } = useForm<TaskValues>({
    resolver: zodResolver(schema),
    defaultValues: task
      ? {
          assignTo: 'Student', studentId: task.studentId, batchId: task.batchId, title: task.title, description: task.description,
          assignedDate: task.assignedDate, dueDate: task.dueDate, priority: task.priority, status: task.status,
          trainerId: task.trainerId, trainerRemarks: task.trainerRemarks, applyToGroup: false,
        }
      : {
          assignTo: 'Student', studentId: '', batchId: '', title: '', description: '', assignedDate: today(), dueDate: '',
          priority: 'Medium', status: 'Not Started', trainerId: '', trainerRemarks: '', applyToGroup: false,
        },
  })

  const assignTo = watch('assignTo')
  const batchId = watch('batchId')
  const activeStudents = students.filter(s => s.status === 'Active')
  const leadOf = (bid: string) => batches.find(b => b.id === bid)?.trainerId ?? ''
  const batchCount = activeStudents.filter(s => s.batchId === batchId).length

  return (
    <form onSubmit={handleSubmit(onSave)} noValidate className="grid gap-4 sm:grid-cols-2">
      {task ? (
        <p className="text-sm sm:col-span-2">
          Student: <b>{students.find(s => s.id === task.studentId)?.name ?? task.studentId}</b> <span className="text-muted">({task.batchId})</span>
        </p>
      ) : (
        <>
          <fieldset className="sm:col-span-2">
            <legend className="text-sm font-medium">Assign to</legend>
            <div className="mt-1 flex gap-2">
              {(['Student', 'Batch'] as const).map(opt => (
                <label key={opt} className="flex cursor-pointer items-center rounded-lg border border-slate-300 px-4 py-1.5 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand-soft has-[:checked]:text-brand">
                  <input
                    type="radio" value={opt} className="sr-only"
                    {...register('assignTo', { onChange: () => { setValue('studentId', ''); setValue('batchId', ''); setValue('trainerId', '') } })}
                  />
                  {opt === 'Student' ? 'One student' : 'Whole batch'}
                </label>
              ))}
            </div>
          </fieldset>
          {assignTo === 'Student' ? (
            <div className="sm:col-span-2">
              <Select
                label="Student"
                options={activeStudents.map(s => ({ value: s.id, label: `${s.name} (${s.id}) · ${s.batchId}` }))}
                {...register('studentId', {
                  onChange: (e: { target: { value: string } }) => {
                    const s = students.find(x => x.id === e.target.value)
                    setValue('batchId', s?.batchId ?? '')
                    setValue('trainerId', s ? leadOf(s.batchId) : '')
                  },
                })}
                error={errors.studentId?.message}
              />
            </div>
          ) : (
            <div className="sm:col-span-2">
              <Select
                label="Batch"
                options={batches.filter(b => b.status !== 'Completed').map(b => ({ value: b.id, label: `${b.name} (${b.id})` }))}
                {...register('batchId', { onChange: (e: { target: { value: string } }) => setValue('trainerId', leadOf(e.target.value)) })}
                error={errors.batchId?.message}
              />
              {batchId && <p className="mt-1 text-xs text-muted">One task is created for each of the {batchCount} active student(s) in this batch.</p>}
            </div>
          )}
        </>
      )}

      <div className="sm:col-span-2">
        <Input label="Task title" {...register('title')} error={errors.title?.message} />
      </div>
      <div className="sm:col-span-2">
        <Textarea label="Description" {...register('description')} error={errors.description?.message} />
      </div>
      <Input label="Assigned date" type="date" {...register('assignedDate')} error={errors.assignedDate?.message} />
      <Input label="Due date" type="date" {...register('dueDate')} error={errors.dueDate?.message} />
      <Select label="Priority" options={PRIORITIES} {...register('priority')} error={errors.priority?.message} />
      <Select label="Trainer" options={trainers.map(t => ({ value: t.id, label: t.name }))} {...register('trainerId')} error={errors.trainerId?.message} />
      {task && <Select label="Status" options={TASK_STATUSES} {...register('status')} error={errors.status?.message} />}
      <div className="sm:col-span-2">
        <Textarea label="Trainer remarks (optional)" {...register('trainerRemarks')} error={errors.trainerRemarks?.message} />
      </div>
      {task && task.groupId && groupSize > 1 && (
        <label className="flex items-start gap-2 text-sm sm:col-span-2">
          <input type="checkbox" {...register('applyToGroup')} className="mt-0.5" />
          <span>
            Apply the title, description, dates, priority and trainer to all {groupSize} students in this assignment
            <span className="block text-xs text-muted">Each student's own status and remarks are not changed.</span>
          </span>
        </label>
      )}
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={isSubmitting}>{task ? 'Save changes' : assignTo === 'Batch' ? 'Assign to batch' : 'Create task'}</Button>
      </div>
    </form>
  )
}