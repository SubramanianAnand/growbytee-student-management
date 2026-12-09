import { lazy } from 'react'
import { createBrowserRouter } from 'react-router-dom'
import DashboardLayout from '../layouts/DashboardLayout'
import Login from '../pages/Login/Login'
import NotFound from '../pages/NotFound'
import RouteError from '../pages/RouteError'

const Dashboard = lazy(() => import('../pages/Dashboard/Dashboard'))
const WalkIns = lazy(() => import('../pages/WalkIns/WalkIns'))
const Registration = lazy(() => import('../pages/Registration/Registration'))
const Students = lazy(() => import('../pages/Students/Students'))
const StudentProfile = lazy(() => import('../pages/StudentProfile/StudentProfile'))
const Fees = lazy(() => import('../pages/Fees/Fees'))
const Batches = lazy(() => import('../pages/Batches/Batches'))
const EmployeeAllocation = lazy(() => import('../pages/EmployeeAllocation/EmployeeAllocation'))
const Attendance = lazy(() => import('../pages/Attendance/Attendance'))
const ClassReports = lazy(() => import('../pages/ClassReports/ClassReports'))
const ReportEditor = lazy(() => import('../pages/ClassReports/ReportEditor'))
const ReportView = lazy(() => import('../pages/ClassReports/ReportView'))
const Tasks = lazy(() => import('../pages/Tasks/Tasks'))
const Performance = lazy(() => import('../pages/Performance/Performance'))
const Reports = lazy(() => import('../pages/Reports/Reports'))

export const router = createBrowserRouter([
  { path: '/login', element: <Login /> },
  {
    path: '/',
    element: <DashboardLayout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Dashboard /> },
      { path: 'walk-ins', element: <WalkIns /> },
      { path: 'registration', element: <Registration /> },
      { path: 'students', element: <Students /> },
      { path: 'students/:id', element: <StudentProfile /> },
      { path: 'fees', element: <Fees /> },
      { path: 'batches', element: <Batches /> },
      { path: 'employees', element: <EmployeeAllocation /> },
      { path: 'attendance', element: <Attendance /> },
      { path: 'class-reports', element: <ClassReports /> },
      { path: 'class-reports/new', element: <ReportEditor /> },
      { path: 'class-reports/:id', element: <ReportView /> },
      { path: 'class-reports/:id/edit', element: <ReportEditor /> },
      { path: 'tasks', element: <Tasks /> },
      { path: 'performance', element: <Performance /> },
      { path: 'reports', element: <Reports /> },
    ],
  },
  { path: '*', element: <NotFound /> },
])