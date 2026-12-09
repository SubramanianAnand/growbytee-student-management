import { useState, Suspense } from 'react'
import { NavLink, Outlet, useLocation, Navigate, Link, useSearchParams } from 'react-router-dom'
import { LayoutDashboard, UserPlus, FilePlus2, Users, Wallet, Layers, UserCog, CalendarCheck, FileText, ListTodo, LineChart, BarChart3, Menu, PanelLeftClose } from 'lucide-react'
import { useAuth } from '../app/AuthContext'
import Favicon from "../../public/favicon.png"
import GlobalSearch from '../components/common/GlobalSearch'
import NotificationBell from '../components/common/NotificationBell'
import ProfileMenu from '../components/common/ProfileMenu'
import { Spinner } from '../components/common/ui'

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/walk-ins', label: 'Student Walk-ins', icon: UserPlus },
  { to: '/registration', label: 'Student Registration', icon: FilePlus2 },
  { to: '/students', label: 'Students', icon: Users },
  { to: '/fees', label: 'Admission & Fees', icon: Wallet },
  { to: '/batches', label: 'Batch Management', icon: Layers },
  { to: '/employees', label: 'Employee / Trainer Allocation', icon: UserCog },
  { to: '/attendance', label: 'Attendance', icon: CalendarCheck },
  { to: '/class-reports', label: 'Class Reports', icon: FileText },
  { to: '/tasks', label: 'Tasks', icon: ListTodo },
  { to: '/performance', label: 'Student Performance', icon: LineChart },
  { to: '/reports', label: 'Reports', icon: BarChart3 }
]

export default function DashboardLayout() {
  const [params] = useSearchParams()
  const { user } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const { pathname } = useLocation()

  if (!user) return <Navigate to="/login" replace />
  const crumbs = pathname.split('/').filter(Boolean); const title = NAV.find(n => n.to === '/' + (crumbs[0] ?? ''))?.label ?? 'Dashboard'

  return <div className="flex min-h-screen">
    {mobile && <div className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden" onClick={() => setMobile(false)} />}
    <aside className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-slate-200 bg-white transition-all lg:sticky lg:top-0 lg:h-screen ${collapsed ? 'lg:w-16' : 'lg:w-64'} w-64 ${mobile ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
      <div className="flex h-14 items-center gap-2 border-b border-slate-200 px-4 font-semibold text-brand">
        <img src={Favicon} className="h-5 w-5 shrink-0" />
        {!collapsed && <span>Growbytee SMS</span>}
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto p-2" aria-label="Main">
        {NAV.map(n =>
          <NavLink key={n.to} to={n.to} end={n.to === '/'} onClick={() => setMobile(false)} title={n.label}
            className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2 text-sm ${isActive ? 'bg-brand-soft font-medium text-brand' : 'text-muted hover:bg-slate-100'}`}>
            <n.icon className="h-4 w-4 shrink-0" />
            {!collapsed && n.label}
          </NavLink>
        )}
      </nav>
      <button onClick={() => setCollapsed(c => !c)} className="hidden items-center gap-2 border-t border-slate-200 p-4 text-sm text-muted lg:flex">
        <PanelLeftClose className="h-4 w-4" />{!collapsed && 'Collapse'}
      </button>
    </aside>
    <div className="min-w-0 flex-1">
      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-slate-200 bg-white px-4">
        <button className="lg:hidden" aria-label="Open menu" onClick={() => setMobile(true)}>
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">
            {title}
          </p>
          <p className="truncate text-xs text-muted">
            <Link to="/">Home</Link>{crumbs.map((c, i) => <span key={i}> / {c}</span>)}
          </p>
        </div>
        <GlobalSearch />
        <NotificationBell />
        <ProfileMenu />
      </header>
      <main className="p-4 md:p-6">
        <Suspense fallback={<Spinner />}>
          <Outlet key={params.get('q') ?? ''} />
        </Suspense>
      </main>
    </div>
  </div>
}
