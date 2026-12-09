import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '../../components/common/ui'
import { Input, Select } from '../../components/common/Field'
import { inr } from '../../utils/format'
import type { Fee } from '../../types/records'

const schema = z
  .object({
    studentId: z.string().min(1, 'Select a student'),
    courseFee: z.number({ message: 'Enter the course fee' }).int('Use whole rupees').positive('Course fee must be more than ₹0'),
    discount: z.number({ message: 'Enter the discount (0 if none)' }).int('Use whole rupees').min(0, 'Discount cannot be negative'),
    nextPaymentDate: z.string(),
  })
  .refine(v => v.discount <= v.courseFee, { path: ['discount'], message: 'Discount cannot be more than the course fee' })

export type FeeValues = z.infer<typeof schema>

interface Props {
  options: { value: string; label: string }[] // students without a fee record (create mode)
  fee?: Fee // present in edit mode
  studentName?: string
  paid: number // already collected; the final fee may never drop below this
  courseFeeFor: (studentId: string) => number
  onSave: (v: FeeValues) => Promise<void>
  onCancel: () => void
}

export default function FeeForm({ options, fee, studentName, paid, courseFeeFor, onSave, onCancel }: Props) {
  const {
    register, handleSubmit, watch, setValue, setError,
    formState: { errors, isSubmitting },
  } = useForm<FeeValues>({
    resolver: zodResolver(schema),
    defaultValues: fee
      ? { studentId: fee.studentId, courseFee: fee.courseFee, discount: fee.discount, nextPaymentDate: fee.nextPaymentDate }
      : { studentId: '', courseFee: 0, discount: 0, nextPaymentDate: '' },
  })

  const final = (Number(watch('courseFee')) || 0) - (Number(watch('discount')) || 0)

  const submit = async (v: FeeValues) => {
    if (v.courseFee - v.discount < paid) {
      setError('discount', { message: `Final fee cannot be less than the ${inr(paid)} already collected` })
      return
    }
    await onSave(v)
  }

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        {fee ? (
          <Input label="Student" value={studentName ?? fee.studentId} readOnly disabled />
        ) : (
          <Select
            label="Student"
            options={options}
            placeholder={options.length ? 'Select a student' : 'Every student already has a fee record'}
            {...register('studentId', {
              onChange: (e: { target: { value: string } }) => {
                const f = courseFeeFor(e.target.value)
                if (f) setValue('courseFee', f)
              },
            })}
            error={errors.studentId?.message}
          />
        )}
      </div>
      <Input label="Course fee (₹)" type="number" min={0} step={1} {...register('courseFee', { valueAsNumber: true })} error={errors.courseFee?.message} />
      <Input label="Discount (₹)" type="number" min={0} step={1} {...register('discount', { valueAsNumber: true })} error={errors.discount?.message} />
      <div className="rounded-lg bg-slate-50 p-3 text-sm sm:col-span-2">
        Final fee = course fee − discount = <b className={final < 0 ? 'text-rose-600' : ''}>{inr(final)}</b>
        {paid > 0 && <span className="text-muted"> · {inr(paid)} collected so far</span>}
      </div>
      <div className="sm:col-span-2">
        <Input label="Next payment date (optional)" type="date" {...register('nextPaymentDate')} error={errors.nextPaymentDate?.message} />
      </div>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={isSubmitting}>{fee ? 'Save changes' : 'Create fee record'}</Button>
      </div>
    </form>
  )
}