import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { batchService } from '../../services/batchService'
import { employeeService } from '../../services/employeeService'
import { generateStudentId, studentService } from '../../services/studentService'
import { walkinService } from '../../services/walkinService'
import { EmptyState, PageHeader, Spinner } from '../../components/common/ui'
import type { Batch, Student, WalkIn } from '../../types'
import RegistrationForm from './RegistrationForm'

interface Ctx {
  batches: Batch[]
  counsellors: string[]
  students: Student[]
  student?: Student
  walkIn?: WalkIn
  newId: string
}

export default function Registration() {
  const [params] = useSearchParams()
  const editId = params.get('edit')
  const walkInId = params.get('walkIn')
  const [ctx, setCtx] = useState<Ctx | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    Promise.all([
      batchService.getAll(),
      employeeService.getAll(),
      studentService.getAll(),
      walkinService.getAll(),
      generateStudentId(),
    ])
      .then(([batches, employees, students, walkins, newId]) => {
        if (!alive) return
        setCtx({
          batches,
          students,
          newId,
          counsellors: employees.filter(e => e.type === 'Counsellor' && e.status === 'Active').map(e => e.name),
          student: students.find(s => s.id === editId),
          walkIn: walkins.find(w => w.id === walkInId),
        })
      })
      .catch(() => {
        if (alive) setError('Could not load the registration data. Refresh the page and try again.')
      })
    return () => {
      alive = false
    }
  }, [editId, walkInId])

  if (error) return <EmptyState title="Registration could not load" hint={error} />
  if (!ctx) return <Spinner />

  if (editId && !ctx.student) return <EmptyState title="Student not found" hint={`No student has the ID ${editId}.`} />
  if (walkInId && !ctx.walkIn) return <EmptyState title="Enquiry not found" hint={`No enquiry has the ID ${walkInId}.`} />
  if (ctx.walkIn?.status === 'Admission')
    return <EmptyState title="Already converted" hint={`${ctx.walkIn.name} has already been registered as a student.`} />

  return (
    <>
      <PageHeader
        title={ctx.student ? 'Edit student' : 'Student registration'}
        subtitle={ctx.student ? `Update the details for ${ctx.student.name}.` : 'Capture the full details once admission is confirmed.'}
      />
      <RegistrationForm
        key={ctx.student?.id ?? ctx.walkIn?.id ?? 'new'}
        newId={ctx.newId}
        batches={ctx.batches}
        counsellors={ctx.counsellors}
        students={ctx.students}
        student={ctx.student}
        walkIn={ctx.walkIn}
      />
    </>
  )
}