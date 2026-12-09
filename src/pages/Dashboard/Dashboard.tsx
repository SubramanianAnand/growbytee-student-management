import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CalendarCheck, FileText, Layers, UserCheck, UserCog, UserPlus, Users, Wallet } from 'lucide-react'
import { attendanceService } from '../../services/attendanceService'
import { batchService } from '../../services/batchService'
import { employeeService } from '../../services/employeeService'
import { feeService } from '../../services/feeService'
import { studentService } from '../../services/studentService'
import { walkinService } from '../../services/walkinService'
import { useLoad } from '../../hooks/useLoad'
import { Badge, Card, EmptyState, PageHeader, Spinner } from '../../components/common/ui'
import { COURSE_NAMES, LEAD_STATUSES, leadTone } from '../../utils/constants'
import { feeTotals } from '../../utils/derive'
import { fmtDate, inr, today } from '../../utils/format'
import { classReportService } from '../../services/classReportService'

const load = () =>
  Promise.all([
    studentService.getAll(),
    walkinService.getAll(),
    batchService.getAll(),
    employeeService.getAll(),
    feeService.getAll(),
    attendanceService.getAll(),
    classReportService.getAll(),
  ])
type Data = Awaited<ReturnType<typeof load>>

const SHORT: Record<string, string> = {
  'Full Stack Development': 'Full Stack',
  'Data Analytics': 'Data',
  'UI/UX Design': 'UI/UX',
  'Digital Marketing': 'Marketing',
}
const PALETTE = ['#4F46E5', '#0D9488', '#D97706', '#0284C7', '#E11D48']
const CLOSED = ['Admission', 'Not Interested']

function Stat({ icon, label, value, hint }: { icon: ReactNode; label: string; value: ReactNode; hint?: string }) {
  return (
    <Card className="!p-4">
      <div className="flex items-start justify-between">
        <p className="text-sm text-muted">{label}</p>
        <span className="rounded-lg bg-brand-soft p-1.5 text-brand">{icon}</span>
      </div>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
    </Card>
  )
}

function ChartCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <h2 className="mb-3 text-sm font-semibold">{title}</h2>
      <div className="h-60">{children}</div>
    </Card>
  )
}

function Row({ title, sub, right }: { title: string; sub: string; right: ReactNode }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2.5">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{title}</p>
        <p className="truncate text-xs text-muted">{sub}</p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1 text-xs">{right}</div>
    </li>
  )
}

function ListCard({ title, to, items, emptyTitle = 'Nothing here yet', emptyHint }: { title: string; to?: string; items: ReactNode[]; emptyTitle?: string; emptyHint?: string }) {
  return (
    <Card>
      <div className="mb-1 flex items-center justify-between">
        <h2 className="text-sm font-semibold">{title}</h2>
        {to && <Link to={to} className="text-xs text-brand hover:underline">View all</Link>}
      </div>
      {items.length ? <ul className="divide-y divide-slate-100">{items}</ul> : <EmptyState title={emptyTitle} hint={emptyHint} />}
    </Card>
  )
}

export default function Dashboard() {
  const { data, loading, error } = useLoad<Data | null>(load, null)
  if (loading) return <Spinner />
  if (error || !data) return <EmptyState title="The dashboard could not load" hint={error} />

  const [students, walkins, batches, employees, fees, attendance, reports] = data
  const t = today()
  const studentById = new Map(students.map(s => [s.id, s]))
  const employeeById = new Map(employees.map(e => [e.id, e]))

  // Only count fees that belong to a student who still exists
  const liveFees = fees.filter(f => studentById.has(f.studentId))
  const totals = liveFees.reduce(
    (a, f) => {
      const x = feeTotals(f)
      return { paid: a.paid + x.paid, pending: a.pending + x.pending }
    },
    { paid: 0, pending: 0 },
  )

  const todayRecords = attendance.filter(a => a.date === t)
  const presentToday = todayRecords.filter(a => a.status === 'Present').length

  // ---- chart data ----
  const byMonth: Record<string, number> = {}
  students.forEach(s => {
    const k = s.joiningDate.slice(0, 7)
    byMonth[k] = (byMonth[k] ?? 0) + 1
  })
  const admissions = Object.keys(byMonth).sort().map(k => ({
    month: new Date(`${k}-01`).toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' }),
    students: byMonth[k],
  }))

  const byCourse: Record<string, { course: string; paid: number; pending: number }> = {}
  liveFees.forEach(f => {
    const c = studentById.get(f.studentId)!.course
    const row = (byCourse[c] ??= { course: SHORT[c] ?? c, paid: 0, pending: 0 })
    const x = feeTotals(f)
    row.paid += x.paid
    row.pending += x.pending
  })
  const revenue = Object.values(byCourse)

  const funnel = LEAD_STATUSES.map(s => ({ status: s, count: walkins.filter(w => w.status === s).length }))

  const attendancePie = [
    { name: 'Present', value: attendance.filter(a => a.status === 'Present').length, fill: '#059669' },
    { name: 'Absent', value: attendance.filter(a => a.status === 'Absent').length, fill: '#E11D48' },
    { name: 'Leave', value: attendance.filter(a => a.status === 'Leave').length, fill: '#D97706' },
  ].filter(d => d.value > 0)

  const coursePie = COURSE_NAMES.map((c, i) => ({
    name: SHORT[c] ?? c,
    value: students.filter(s => s.course === c).length,
    fill: PALETTE[i % PALETTE.length],
  })).filter(d => d.value > 0)

  // ---- list data ----
  const recentStudents = [...students].sort((a, b) => b.joiningDate.localeCompare(a.joiningDate)).slice(0, 5)
  const recentEnquiries = [...walkins].sort((a, b) => b.enquiryDate.localeCompare(a.enquiryDate)).slice(0, 5)
  const followUps = walkins.filter(w => !CLOSED.includes(w.status)).sort((a, b) => a.followUpDate.localeCompare(b.followUpDate)).slice(0, 5)
  const payments = liveFees
    .filter(f => feeTotals(f).pending > 0 && f.nextPaymentDate)
    .sort((a, b) => a.nextPaymentDate.localeCompare(b.nextPaymentDate))
    .slice(0, 5)
  const runningBatches = batches.filter(b => b.status === 'Running')
  const recentReports = [...reports].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5)

  const rupeeAxis = (v: number) => `₹${v / 1000}k`

  return (
    <>
      <PageHeader title="Dashboard" subtitle="A live summary of enquiries, students, fees and attendance." />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={<Users className="h-4 w-4" />} label="Total students" value={students.length} />
        <Stat icon={<UserCheck className="h-4 w-4" />} label="Active students" value={students.filter(s => s.status === 'Active').length} />
        <Stat icon={<UserPlus className="h-4 w-4" />} label="New enquiries" value={walkins.filter(w => w.status === 'New').length} hint="Not yet contacted" />
        <Stat icon={<Layers className="h-4 w-4" />} label="Total batches" value={batches.length} hint={`${runningBatches.length} running`} />
        <Stat icon={<UserCog className="h-4 w-4" />} label="Total trainers" value={employees.filter(e => e.type === 'Trainer' && e.status === 'Active').length} hint="Active trainers" />
        <Stat icon={<Wallet className="h-4 w-4" />} label="Total revenue" value={inr(totals.paid)} hint="Collected so far" />
        <Stat icon={<FileText className="h-4 w-4" />} label="Pending fees" value={inr(totals.pending)} hint="Still to collect" />
        <Stat
          icon={<CalendarCheck className="h-4 w-4" />}
          label="Today's attendance"
          value={todayRecords.length ? `${Math.round((presentToday / todayRecords.length) * 100)}%` : '—'}
          hint={todayRecords.length ? `${presentToday} of ${todayRecords.length} present` : 'None marked today'}
        />
      </div>

      <div className="mb-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <ChartCard title="Student admissions by month">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={admissions}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="students" name="Admissions" fill="#4F46E5" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Revenue vs pending fees">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={revenue}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="course" tick={{ fontSize: 12 }} />
              <YAxis tickFormatter={rupeeAxis} tick={{ fontSize: 12 }} />
              <Tooltip formatter={v => inr(Number(v))} />
              <Legend />
              <Bar dataKey="paid" name="Collected" fill="#059669" radius={[4, 4, 0, 0]} />
              <Bar dataKey="pending" name="Pending" fill="#D97706" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Enquiry conversion">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={funnel} layout="vertical" margin={{ left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
              <YAxis type="category" dataKey="status" width={100} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="count" name="Enquiries" fill="#0D9488" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Attendance overview (all classes)">
          {attendancePie.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={attendancePie} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} />
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState title="No attendance yet" hint="Marked classes will appear here." />
          )}
        </ChartCard>

        <ChartCard title="Course distribution">
          {coursePie.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={coursePie} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} />
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState title="No students yet" hint="Register a student to see the split." />
          )}
        </ChartCard>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <ListCard
          title="Recent student registrations"
          to="/students"
          items={recentStudents.map(s => (
            <Row key={s.id} title={s.name} sub={s.course} right={<span className="text-muted">{fmtDate(s.joiningDate)}</span>} />
          ))}
        />
        <ListCard
          title="Recent enquiries"
          to="/walk-ins"
          items={recentEnquiries.map(w => (
            <Row key={w.id} title={w.name} sub={`${w.course} · ${w.source}`} right={<Badge tone={leadTone[w.status]}>{w.status}</Badge>} />
          ))}
        />
        <ListCard
          title="Upcoming follow-ups"
          to="/walk-ins"
          emptyTitle="No follow-ups due"
          items={followUps.map(w => (
            <Row
              key={w.id}
              title={w.name}
              sub={`${w.counsellor} · ${w.status}`}
              right={
                <>
                  <span className="text-muted">{fmtDate(w.followUpDate)}</span>
                  {w.followUpDate < t && <Badge tone="danger">Overdue</Badge>}
                </>
              }
            />
          ))}
        />
        <ListCard
          title="Upcoming payments"
          to="/fees"
          emptyTitle="No payments due"
          items={payments.map(f => (
            <Row
              key={f.id}
              title={studentById.get(f.studentId)!.name}
              sub={`${inr(feeTotals(f).pending)} pending`}
              right={
                <>
                  <span className="text-muted">{fmtDate(f.nextPaymentDate)}</span>
                  {f.nextPaymentDate < t && <Badge tone="danger">Overdue</Badge>}
                </>
              }
            />
          ))}
        />
        <ListCard
          title="Active batches"
          to="/batches"
          items={runningBatches.map(b => (
            <Row
              key={b.id}
              title={b.name}
              sub={`${employeeById.get(b.trainerId)?.name ?? 'No trainer'} · ${b.days.join(', ')}`}
              right={<span className="text-muted">{students.filter(s => s.batchId === b.id && s.status === 'Active').length}/{b.capacity} seats</span>}
            />
          ))}
        />
        <ListCard
          title="Recent class reports"
          to="/class-reports"
          emptyTitle="No class reports yet"
          emptyHint="Reports that trainers submit after each class will appear here."
          items={recentReports.map(r => (
            <Row key={r.id} title={r.topic} sub={`${r.batchId} · ${employeeById.get(r.trainerId)?.name ?? 'Trainer'}`} right={<span className="text-muted">{fmtDate(r.date)}</span>} />
          ))}
        />
      </div>
    </>
  )
}