import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '../../components/common/ui'
import { Input, Select, Textarea } from '../../components/common/Field'
import { STUDENT_ALLOCATABLE } from '../../utils/constants'
import { today } from '../../utils/format'
import type { Batch, Employee, Student } from '../../types'
import type { Allocation } from '../../types/records'

const schema = z.object({
  targetType: z.enum(['Batch', 'Student'], { message: 'Choose what to allocate to' }),
  targetId: z.string().min(1, 'Select a batch or student'),
  role: z.string().trim().min(3, 'Describe the responsibility'),
  startDate: z.string().min(1, 'Pick the start date'),
  remarks: z.string(),
})

export type AllocationValues = z.infer<typeof schema>

interface Props {
  employee: Employee
  batches: Batch[]
  students: Student[]
  activeAllocations: Allocation[] // this employee's current allocations
  leadBatchIds: string[] // batches this employee already leads
  onSave: (v: AllocationValues) => Promise<void>
  onCancel: () => void
}

export default function AllocationForm({ employee, batches, students, activeAllocations, leadBatchIds, onSave, onCancel }: Props) {
  const {
    register, handleSubmit, watch, setValue, setError,
    formState: { errors, isSubmitting },
  } = useForm<AllocationValues>({
    resolver: zodResolver(schema),
    defaultValues: { targetType: 'Batch', targetId: '', role: '', startDate: today(), remarks: '' },
  })

  const targetType = watch('targetType')
  const types = STUDENT_ALLOCATABLE.includes(employee.type) ? ['Batch', 'Student'] : ['Batch']
  const options =
    targetType === 'Student'
      ? students.filter(s => s.status === 'Active' || s.status === 'On Hold').map(s => ({ value: s.id, label: `${s.name} (${s.id})` }))
      : batches.filter(b => b.status !== 'Completed').map(b => ({ value: b.id, label: `${b.name} (${b.id})` }))

  const submit = async (v: AllocationValues) => {
    if (v.targetType === 'Batch' && leadBatchIds.includes(v.targetId)) {
      setError('targetId', { message: `${employee.name} is already the lead trainer of this batch` })
      return
    }
    if (activeAllocations.some(a => a.targetType === v.targetType && a.targetId === v.targetId)) {
      setError('targetId', { message: 'This employee already has an active allocation to this target' })
      return
    }
    await onSave(v)
  }

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="grid gap-4 sm:grid-cols-2">
      <p className="text-sm text-muted sm:col-span-2">
        Allocating <b className="text-ink">{employee.name}</b> ({employee.type})
      </p>
      <Select
        label="Allocate to"
        options={types}
        {...register('targetType', { onChange: () => setValue('targetId', '') })}
        error={errors.targetType?.message}
      />
      <Select label={targetType === 'Student' ? 'Student' : 'Batch'} options={options} {...register('targetId')} error={errors.targetId?.message} />
      <Input label="Responsibility" placeholder="e.g. Code mentoring" {...register('role')} error={errors.role?.message} />
      <Input label="Start date" type="date" {...register('startDate')} error={errors.startDate?.message} />
      <div className="sm:col-span-2">
        <Textarea label="Remarks" {...register('remarks')} error={errors.remarks?.message} />
      </div>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={isSubmitting}>Allocate</Button>
      </div>
    </form>
  )
}