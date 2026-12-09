import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '../../components/common/ui'
import { Input, Select, Textarea } from '../../components/common/Field'
import { COURSE_NAMES, LEAD_STATUSES, QUALIFICATIONS, SOURCES } from '../../utils/constants'
import { today } from '../../utils/format'
import type { WalkIn } from '../../types'

const schema = z
    .object({
        name: z.string().trim().min(2, 'Enter the student name'),
        mobile: z.string().regex(/^[6-9]\d{9}$/, 'Enter a 10-digit mobile number starting with 6, 7, 8 or 9'),
        email: z.string().email('Enter a valid email address'),
        course: z.string().min(1, 'Select a course'),
        qualification: z.string().min(1, 'Select a qualification'),
        location: z.string().trim().min(2, 'Enter the location'),
        source: z.enum(SOURCES, { message: 'Select a source' }),
        counsellor: z.string().min(1, 'Select a counsellor'),
        enquiryDate: z.string().min(1, 'Pick the enquiry date'),
        remarks: z.string(),
        followUpDate: z.string().min(1, 'Pick a follow-up date'),
        status: z.enum(LEAD_STATUSES),
    })
    .refine(d => d.followUpDate >= d.enquiryDate, {
        path: ['followUpDate'],
        message: 'Follow-up cannot be before the enquiry date',
    })

export type WalkInValues = z.infer<typeof schema>

interface Props {
    initial?: WalkIn
    counsellors: string[]
    onSave: (values: WalkInValues) => Promise<void>
    onCancel: () => void
}

export default function WalkInForm({ initial, counsellors, onSave, onCancel }: Props) {
    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
    } = useForm<WalkInValues>({
        resolver: zodResolver(schema),
        defaultValues: initial
            ? { ...initial }
            : {
                name: '', mobile: '', email: '', course: '', qualification: '', location: '',
                source: 'Walk-in', counsellor: '', enquiryDate: today(), remarks: '', followUpDate: '', status: 'New',
            },
    })

    return (
        <form onSubmit={handleSubmit(onSave)} noValidate className="grid gap-4 sm:grid-cols-2">
            <Input label="Student name" {...register('name')} error={errors.name?.message} />
            <Input label="Mobile number" type="tel" inputMode="numeric" maxLength={10} {...register('mobile')} error={errors.mobile?.message} />
            <Input label="Email" type="email" {...register('email')} error={errors.email?.message} />
            <Input label="Location" {...register('location')} error={errors.location?.message} />
            <Select label="Course interested" options={COURSE_NAMES} {...register('course')} error={errors.course?.message} />
            <Select label="Qualification" options={QUALIFICATIONS} {...register('qualification')} error={errors.qualification?.message} />
            <Select label="Source" options={SOURCES} {...register('source')} error={errors.source?.message} />
            <Select label="Counsellor" options={counsellors} {...register('counsellor')} error={errors.counsellor?.message} />
            <Input label="Enquiry date" type="date" {...register('enquiryDate')} error={errors.enquiryDate?.message} />
            <Input label="Follow-up date" type="date" {...register('followUpDate')} error={errors.followUpDate?.message} />
            <div className="sm:col-span-2">
                <Textarea label="Remarks" {...register('remarks')} error={errors.remarks?.message} />
            </div>
            <div className="flex justify-end gap-2 sm:col-span-2">
                <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
                <Button type="submit" disabled={isSubmitting}>{initial ? 'Save changes' : 'Add enquiry'}</Button>
            </div>
        </form>
    )
}