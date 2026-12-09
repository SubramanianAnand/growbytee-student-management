import { Link, useParams, useSearchParams } from 'react-router-dom'
import { attendanceService } from '../../services/attendanceService'
import { batchService } from '../../services/batchService'
import { classReportService } from '../../services/classReportService'
import { employeeService } from '../../services/employeeService'
import { studentService } from '../../services/studentService'
import { useLoad } from '../../hooks/useLoad'
import { EmptyState, PageHeader, Spinner } from '../../components/common/ui'
import ReportForm from './ReportForm'

const load = () =>
  Promise.all([classReportService.getAll(), batchService.getAll(), employeeService.getAll(), studentService.getAll(), attendanceService.getAll()])
type Data = Awaited<ReturnType<typeof load>>

export default function ReportEditor() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const { data, loading, error } = useLoad<Data | null>(load, null)

  if (loading) return <Spinner />
  if (error || !data) return <EmptyState title="The report form could not load" hint={error} />
  const [reports, batches, employees, students, attendance] = data

  const report = reports.find(r => r.id === id)
  if (id && !report) {
    return <EmptyState title="Report not found" hint={`No report has the ID ${id}.`} action={<Link to="/class-reports" className="text-sm text-brand hover:underline">Back to class reports</Link>} />
  }

  const batch = params.get('batch')
  const date = params.get('date')

  return (
    <>
      <PageHeader title={report ? 'Edit class report' : 'New class report'} subtitle="Written by the trainer after every class." />
      <ReportForm
        key={report?.id ?? 'new'}
        report={report}
        reports={reports}
        batches={batches}
        trainers={employees.filter(e => e.type === 'Trainer' && e.status === 'Active')}
        students={students}
        attendance={attendance}
        prefill={batch && date ? { batchId: batch, date } : undefined}
      />
    </>
  )
}