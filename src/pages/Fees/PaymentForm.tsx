import { useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '../../components/common/ui'
import { Input, Select, Textarea } from '../../components/common/Field'
import { PAYMENT_MODES } from '../../utils/constants'
import { inr, today } from '../../utils/format'

const makeSchema = (pending: number) =>
  z
    .object({
      amount: z
        .number({ message: 'Enter the amount received' })
        .int('Use whole rupees')
        .positive('Amount must be more than ₹0')
        .max(pending, `Amount cannot be more than the pending ${inr(pending)}`),
      date: z.string().min(1, 'Pick the payment date').refine(d => d <= today(), 'Payment date cannot be in the future'),
      mode: z.enum(PAYMENT_MODES, { message: 'Select a payment mode' }),
      remarks: z.string(),
      nextPaymentDate: z.string(),
    })
    .refine(v => v.amount >= pending || v.nextPaymentDate, {
      path: ['nextPaymentDate'],
      message: 'Set the next payment date for the remaining balance',
    })
    .refine(v => !v.nextPaymentDate || v.nextPaymentDate >= v.date, {
      path: ['nextPaymentDate'],
      message: 'Next payment cannot be before this payment',
    })

export type PaymentValues = z.infer<ReturnType<typeof makeSchema>>

interface Props {
  pending: number
  nextPaymentDate: string
  onSave: (v: PaymentValues) => Promise<void>
  onCancel: () => void
}

export default function PaymentForm({ pending, nextPaymentDate, onSave, onCancel }: Props) {
  const schema = useMemo(() => makeSchema(pending), [pending])
  const {
    register, handleSubmit, setValue,
    formState: { errors, isSubmitting },
  } = useForm<PaymentValues>({
    resolver: zodResolver(schema),
    defaultValues: { date: today(), remarks: '', nextPaymentDate },
  })

  return (
    <form onSubmit={handleSubmit(onSave)} noValidate className="grid gap-4 sm:grid-cols-2">
      <p className="rounded-lg bg-slate-50 p-3 text-sm sm:col-span-2">
        Pending amount: <b>{inr(pending)}</b>
      </p>
      <div>
        <Input label="Amount received (₹)" type="number" min={1} step={1} {...register('amount', { valueAsNumber: true })} error={errors.amount?.message} />
        <button type="button" onClick={() => setValue('amount', pending)} className="mt-1 text-xs text-brand hover:underline">
          Pay the full balance
        </button>
      </div>
      <Input label="Payment date" type="date" max={today()} {...register('date')} error={errors.date?.message} />
      <Select label="Payment mode" options={PAYMENT_MODES} {...register('mode')} error={errors.mode?.message} />
      <Input label="Next payment date" type="date" {...register('nextPaymentDate')} error={errors.nextPaymentDate?.message} />
      <div className="sm:col-span-2">
        <Textarea label="Remarks" {...register('remarks')} error={errors.remarks?.message} />
      </div>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={isSubmitting}>Record payment</Button>
      </div>
    </form>
  )
}