import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '../../components/common/ui'
import { Input, Select } from '../../components/common/Field'
import { EMPLOYEE_TYPES } from '../../utils/constants'
import type { Employee } from '../../types'

const schema = z.object({
    name: z.string().trim().min(2, 'Enter the employee name'),
    type: z.enum(EMPLOYEE_TYPES, { message: 'Select an employee type' }),
    email: z.string().email('Enter a valid email address'),
    mobile: z.string().regex(/^[6-9]\d{9}$/, 'Enter a 10-digit mobile number starting with 6, 7, 8 or 9'),
    status: z.enum(['Active', 'Inactive'], { message: 'Select a status' }),
})

export type EmployeeValues = z.infer<typeof schema>

interface Props {
    employee?: Employee
    employees: Employee[]
    leadBatchCount: number
    activeAllocationCount: number
    onSave: (v: EmployeeValues) => Promise<void>
    onCancel: () => void
}

export default function EmployeeForm({ employee, employees, leadBatchCount, activeAllocationCount, onSave, onCancel }: Props) {
    const {
        register, handleSubmit, setError,
        formState: { errors, isSubmitting },
    } = useForm<EmployeeValues>({
        resolver: zodResolver(schema),
        defaultValues: employee
            ? { name: employee.name, type: employee.type, email: employee.email, mobile: employee.mobile, status: employee.status }
            : { name: '', email: '', mobile: '', status: 'Active' },
    })

    const submit = async (v: EmployeeValues) => {
        if (employees.some(e => e.id !== employee?.id && e.email.toLowerCase() === v.email.toLowerCase())) {
            setError('email', { message: 'Another employee already uses this email' })
            return
        }
        const assignments = leadBatchCount + activeAllocationCount
        if (employee && v.status === 'Inactive' && assignments > 0) {
            setError('status', { message: `End their ${assignments} current assignment(s) before deactivating` })
            return
        }
        if (employee && employee.type === 'Trainer' && v.type !== 'Trainer' && leadBatchCount > 0) {
            setError('type', { message: 'Lead trainer of a batch. Assign another trainer in Batch Management first.' })
            return
        }
        await onSave(v)
    }

    return (
        <form onSubmit={handleSubmit(submit)} noValidate className="grid gap-4 sm:grid-cols-2">
            <Input label="Full name" {...register('name')} error={errors.name?.message} />
            <Select label="Employee type" options={EMPLOYEE_TYPES} {...register('type')} error={errors.type?.message} />
            <Input label="Email" type="email" {...register('email')} error={errors.email?.message} />
            <Input label="Mobile number" type="tel" inputMode="numeric" maxLength={10} {...register('mobile')} error={errors.mobile?.message} />
            <Select label="Status" options={['Active', 'Inactive']} {...register('status')} error={errors.status?.message} />
            <div className="flex items-end justify-end gap-2">
                <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
                <Button type="submit" disabled={isSubmitting}>{employee ? 'Save changes' : 'Add employee'}</Button>
            </div>
        </form>
    )
}