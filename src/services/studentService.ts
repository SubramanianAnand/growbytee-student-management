import seed from '../data/students.json'
import type { Student } from '../types'
import { createService } from './mockStore'
import { attendanceService } from './attendanceService'
import { feeService } from './feeService'
import { walkinService } from './walkinService'
import { deleteTasks, taskService } from './taskService'
import { assessmentService } from './assessmentService'

export const studentService = createService<Student>('students', seed as Student[], 'STU-')
/** STU-YYYY-00125 style id, based on the highest existing sequence number */
export async function generateStudentId(year = new Date().getFullYear()) {
  const all = await studentService.getAll()
  const max = all.reduce((m, s) => Math.max(m, Number(s.id.split('-')[2]) || 0), 0)
  return `STU-${year}-${String(max + 1).padStart(5, '0')}`
}

/** Deleting a student also removes their fees and attendance, and reopens the enquiry they came from. */
export async function deleteStudentCascade(id: string) {
  const student = await studentService.getById(id)
  await studentService.delete(id)

  const [fees, attendance] = await Promise.all([feeService.getAll(), attendanceService.getAll()])
  await Promise.all([
    ...fees.filter(f => f.studentId === id).map(f => feeService.delete(f.id)),
    ...attendance.filter(a => a.studentId === id).map(a => attendanceService.delete(a.id)),
  ])
  const tasks = await taskService.getAll()
  await deleteTasks(tasks.filter(t => t.studentId === id).map(t => t.id))
  const assessments = await assessmentService.getAll()
  await Promise.all(assessments.filter(a => a.studentId === id).map(a => assessmentService.delete(a.id)))

  if (student?.walkInId) await walkinService.update(student.walkInId, { status: 'Interested' })
}
