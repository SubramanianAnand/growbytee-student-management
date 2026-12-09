import { useEffect, type ChangeEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { studentService } from '../../services/studentService'
import { walkinService } from '../../services/walkinService'
import { useToast } from '../../components/common/Toast'
import { Button, Card } from '../../components/common/ui'
import { Input, Select, Textarea } from '../../components/common/Field'
import { COURSES, COURSE_NAMES, GENDERS, MODES, QUALIFICATIONS } from '../../utils/constants'
import { today } from '../../utils/format'
import type { Batch, Student, WalkIn } from '../../types'

const schema = z.object({
    name: z.string().trim().min(2, 'Enter the student name'),
    mobile: z.string().regex(/^[6-9]\d{9}$/, 'Enter a 10-digit mobile number starting with 6, 7, 8 or 9'),
    email: z.string().email('Enter a valid email address'),
    dob: z.string().min(1, 'Pick the date of birth').refine(d => d < today(), 'Date of birth must be in the past'),
    gender: z.enum(GENDERS, { message: 'Select a gender' }),
    address: z.string().trim().min(5, 'Enter the full address'),
    qualification: z.string().min(1, 'Select a qualification'),
    course: z.string().min(1, 'Select a course'),
    joiningDate: z.string().min(1, 'Pick the joining date'),
    batchId: z.string().min(1, 'Select a batch'),
    mode: z.enum(MODES, { message: 'Select a mode' }),
    counsellor: z.string().min(1, 'Select a counsellor'),
    photo: z.string().optional(),
})
type Values = z.infer<typeof schema>

interface Props {
    newId: string
    batches: Batch[]
    counsellors: string[]
    students: Student[]
    student?: Student
    walkIn?: WalkIn
}

export default function RegistrationForm({ newId, batches, counsellors, students, student, walkIn }: Props) {
    const nav = useNavigate()
    const toast = useToast()
    const id = student?.id ?? newId

    const {
        register, handleSubmit, watch, setValue, setError,
        formState: { errors, isSubmitting },
    } = useForm<Values>({
        resolver: zodResolver(schema),
        defaultValues: student
            ? { ...student }
            : walkIn
                ? {
                    name: walkIn.name, mobile: walkIn.mobile, email: walkIn.email, qualification: walkIn.qualification,
                    course: walkIn.course, counsellor: walkIn.counsellor, joiningDate: today(),
                    dob: '', address: '', batchId: '',
                }
                : { name: '', mobile: '', email: '', dob: '', address: '', qualification: '', course: '', joiningDate: today(), batchId: '', counsellor: '' },
    })

    // The photo is set with setValue (no <input> is bound to it), so register the field explicitly
    useEffect(() => { register('photo') }, [register])

    const course = watch('course')
    const photo = watch('photo')
    const name = watch('name')
    const selectedBatchId = watch('batchId')
    const duration = COURSES[course]?.duration ?? ''

    const batchOptions = batches
        .filter(b => b.course === course && b.status !== 'Completed')
        .map(b => ({ value: b.id, label: `${b.name} (${b.id})` }))
    const selectedBatch = batches.find(b => b.id === selectedBatchId)
    const seatsTaken = (batchId: string) =>
        students.filter(s => s.batchId === batchId && s.status === 'Active' && s.id !== id).length

    const onPhoto = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return
        if (!file.type.startsWith('image/')) return toast('Choose an image file (JPG or PNG).', false)
        if (file.size > 300 * 1024) return toast('The photo must be under 300 KB.', false)
        const reader = new FileReader()
        reader.onload = () => setValue('photo', String(reader.result))
        reader.readAsDataURL(file)
    }

    const onSubmit = async (v: Values) => {
        if (students.some(s => s.mobile === v.mobile && s.id !== id)) {
            setError('mobile', { message: 'A student with this mobile number already exists' })
            return
        }
        if (selectedBatch && seatsTaken(selectedBatch.id) >= selectedBatch.capacity) {
            setError('batchId', { message: 'This batch is full. Choose another batch.' })
            return
        }
        const record: Omit<Student, 'id'> = {
            ...v,
            duration,
            status: student?.status ?? 'Active',
            walkInId: student?.walkInId ?? walkIn?.id,
        }
        try {
            if (student) {
                await studentService.update(id, record)
                toast('Student details updated')
            } else {
                await studentService.create({ ...record, id })
                if (walkIn) await walkinService.update(walkIn.id, { status: 'Admission' })
                toast(`Student ${id} registered`)
            }
            nav('/students')
        } catch {
            toast('Could not save the registration. Try again.', false)
        }
    }

    return (
        <Card>
            {walkIn && (
                <p className="mb-5 rounded-lg bg-brand-soft p-3 text-sm text-brand">
                    Pre-filled from enquiry {walkIn.id} ({walkIn.name}). Review it and complete the remaining fields.
                </p>
            )}
            <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4 sm:grid-cols-2">
                <div className="flex items-center gap-4 sm:col-span-2">
                    {photo ? (
                        <img src={photo} alt="Student preview" className="h-20 w-20 rounded-full border border-slate-200 object-cover" />
                    ) : (
                        <div className="grid h-20 w-20 place-items-center rounded-full bg-brand-soft text-2xl font-semibold text-brand">
                            {name.trim() ? name.trim()[0].toUpperCase() : '?'}
                        </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                        <label className="cursor-pointer rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium hover:bg-slate-50 focus-within:ring-2 focus-within:ring-brand">
                            <input type="file" accept="image/*" onChange={onPhoto} className="sr-only" />
                            {photo ? 'Change photo' : 'Upload photo'}
                        </label>
                        {photo && <Button type="button" variant="ghost" onClick={() => setValue('photo', undefined)}>Remove</Button>}
                        <p className="w-full text-xs text-muted">JPG or PNG, up to 300 KB. Optional.</p>
                    </div>
                </div>

                <Input label="Student ID" value={id} readOnly disabled />
                <Input label="Full name" {...register('name')} error={errors.name?.message} />
                <Input label="Mobile number" type="tel" inputMode="numeric" maxLength={10} {...register('mobile')} error={errors.mobile?.message} />
                <Input label="Email" type="email" {...register('email')} error={errors.email?.message} />
                <Input label="Date of birth" type="date" max={today()} {...register('dob')} error={errors.dob?.message} />
                <Select label="Gender" options={GENDERS} {...register('gender')} error={errors.gender?.message} />
                <div className="sm:col-span-2">
                    <Textarea label="Address" {...register('address')} error={errors.address?.message} />
                </div>
                <Select label="Qualification" options={QUALIFICATIONS} {...register('qualification')} error={errors.qualification?.message} />
                <Select label="Assigned counsellor" options={counsellors} {...register('counsellor')} error={errors.counsellor?.message} />

                <Select
                    label="Course"
                    options={COURSE_NAMES}
                    {...register('course', { onChange: () => setValue('batchId', '') })}
                    error={errors.course?.message}
                />
                <Input label="Course duration" value={duration} placeholder="Set by the course" readOnly disabled />
                <div>
                    <Select
                        label="Batch"
                        options={batchOptions}
                        placeholder={course ? 'Select a batch' : 'Select a course first'}
                        {...register('batchId')}
                        error={errors.batchId?.message}
                    />
                    {selectedBatch && (
                        <p className="mt-1 text-xs text-muted">
                            {seatsTaken(selectedBatch.id)} of {selectedBatch.capacity} seats taken · {selectedBatch.days.join(', ')} · {selectedBatch.timing}
                        </p>
                    )}
                </div>
                <Select label="Mode" options={MODES} {...register('mode')} error={errors.mode?.message} />
                <Input label="Joining date" type="date" {...register('joiningDate')} error={errors.joiningDate?.message} />

                <div className="flex justify-end gap-2 sm:col-span-2">
                    <Button type="button" variant="secondary" onClick={() => nav(walkIn ? '/walk-ins' : '/students')}>Cancel</Button>
                    <Button type="submit" disabled={isSubmitting}>{student ? 'Save changes' : 'Register student'}</Button>
                </div>
            </form>
        </Card>
    )
}