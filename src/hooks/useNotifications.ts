import { useCallback, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { loadReportData } from '../services/reportService'
import { feeTotals, isTaskOverdue } from '../utils/derive'
import { fmtDate, inr, today } from '../utils/format'
import type { ReportData } from '../types/reports'

export interface Notice {
  id: string
  tone: 'danger' | 'warning'
  title: string
  detail: string
  to: string
  count: number
}

const CLOSED = ['Admission', 'Not Interested']
const list = (items: string[], max = 3) => (items.length <= max ? items.join(', ') : `${items.slice(0, max).join(', ')} and ${items.length - max} more`)

function buildNotices(d: ReportData): Notice[] {
  const t = today()
  const week = new Date(Date.now() + 7 * 864e5).toLocaleDateString('en-CA')
  const notices: Notice[] = []
  const add = (id: string, tone: Notice['tone'], title: string, to: string, items: string[]) => {
    if (items.length) notices.push({ id, tone, title, to, count: items.length, detail: list(items) })
  }

  const studentById = new Map(d.students.map(s => [s.id, s]))
  const openLeads = d.walkins.filter(w => !CLOSED.includes(w.status))
  add('follow-over', 'danger', 'Overdue follow-ups', '/walk-ins', openLeads.filter(w => w.followUpDate < t).map(w => w.name))
  add('follow-today', 'warning', 'Follow-ups due today', '/walk-ins', openLeads.filter(w => w.followUpDate === t).map(w => w.name))

  const dues = d.fees
    .filter(f => studentById.has(f.studentId))
    .map(f => ({ fee: f, pending: feeTotals(f).pending, name: studentById.get(f.studentId)!.name }))
    .filter(x => x.pending > 0 && x.fee.nextPaymentDate)
  add('pay-over', 'danger', 'Overdue payments', '/fees', dues.filter(x => x.fee.nextPaymentDate < t).map(x => `${x.name} (${inr(x.pending)})`))
  add('pay-week', 'warning', 'Payments due in 7 days', '/fees', dues.filter(x => x.fee.nextPaymentDate >= t && x.fee.nextPaymentDate <= week).map(x => `${x.name} (${fmtDate(x.fee.nextPaymentDate)})`))

  const reported = new Set(d.classReports.map(r => `${r.batchId}|${r.date}`))
  const awaiting = [...new Set(d.attendance.map(a => `${a.batchId}|${a.date}`))].filter(k => !reported.has(k)).sort().reverse()
  add('reports', 'warning', 'Classes awaiting a report', '/class-reports', awaiting.map(k => `${k.split('|')[0]} · ${fmtDate(k.split('|')[1])}`))

  add('tasks', 'danger', 'Overdue tasks', '/tasks', d.tasks.filter(x => isTaskOverdue(x)).map(x => `${x.title} (${studentById.get(x.studentId)?.name ?? x.studentId})`))
  return notices
}

/** Notifications computed from live data. Refreshed on every page change and when the bell opens. */
export function useNotifications() {
  const { pathname } = useLocation()
  const [notices, setNotices] = useState<Notice[]>([])

  const reload = useCallback(
    () => loadReportData().then(d => setNotices(buildNotices(d))).catch(() => setNotices([])),
    [],
  )
  useEffect(() => {
    reload()
  }, [pathname, reload])

  return { notices, total: notices.reduce((s, n) => s + n.count, 0), reload }
}