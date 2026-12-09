import { useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Download } from 'lucide-react'
import { EMPTY_FILTERS, loadReportData } from '../../services/reportService'
import { useLoad } from '../../hooks/useLoad'
import { useToast } from '../../components/common/Toast'
import { Button, Card, EmptyState, PageHeader, Spinner } from '../../components/common/ui'
import { DataTable, type Column } from '../../components/common/DataTable'
import { FilterSelect, SearchBox, inputCls } from '../../components/common/Field'
import ReportChart from '../../components/charts/ReportChart'
import { COURSE_NAMES } from '../../utils/constants'
import { downloadCsv, toCsv } from '../../utils/csv'
import { today } from '../../utils/format'
import type { ReportData, ReportFilters } from '../../types/reports'
import { REPORTS } from './registry'

const Stat = ({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) => (
  <Card className="!p-4">
    <p className="text-sm text-muted">{label}</p>
    <p className="mt-1 text-2xl font-semibold">{value}</p>
    {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
  </Card>
)

export default function Reports() {
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const def = REPORTS.find(r => r.key === params.get('report')) ?? REPORTS[0]
  const { data, loading, error } = useLoad<ReportData | null>(loadReportData, null)
  const [f, setF] = useState<ReportFilters>(EMPTY_FILTERS)
  const set = (k: keyof ReportFilters) => (v: string) => setF(s => ({ ...s, [k]: v }))

  const result = useMemo(() => (data ? def.build(data, f) : null), [data, def, f])

  const choose = (key: string) => {
    setParams({ report: key })
    setF(EMPTY_FILTERS) // filters from one report would silently hide rows in another
  }

  const exportCsv = () => {
    if (!result || result.rows.length === 0) return
    const csv = toCsv(def.columns.map(c => c.header), result.rows.map(r => def.columns.map(c => c.value(r))))
    downloadCsv(`${def.key}-report-${today()}.csv`, csv)
    toast(`Exported ${result.rows.length} row(s) to CSV`)
  }

  if (error) return <EmptyState title="Reports could not load" hint={error} />
  if (loading || !data || !result) return <Spinner />

  const columns: Column<{ id: string }>[] = def.columns.map(c => ({
    key: c.key,
    header: c.header,
    sort: c.value,
    render: r => (c.render ? c.render(r) : c.value(r)),
  }))
  const has = (k: string) => def.filters.includes(k as never)
  const filtersOn = Object.values(f).some(Boolean)

  return (
    <>
      <PageHeader
        title="Reports"
        subtitle={def.description}
        actions={
          <Button onClick={exportCsv} disabled={result.rows.length === 0}>
            <Download className="h-4 w-4" /> Export CSV
          </Button>
        }
      />

      <div role="tablist" aria-label="Reports" className="mb-4 flex overflow-x-auto border-b border-slate-200">
        {REPORTS.map(r => (
          <button
            key={r.key} role="tab" aria-selected={r.key === def.key} onClick={() => choose(r.key)}
            className={`-mb-px shrink-0 border-b-2 px-4 py-2 text-sm font-medium ${r.key === def.key ? 'border-brand text-brand' : 'border-transparent text-muted hover:text-ink'}`}
          >
            {r.title}
          </button>
        ))}
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-2">
        {has('search') && <SearchBox value={f.q} onChange={set('q')} placeholder="Search this report" />}
        {has('course') && <FilterSelect label="All courses" value={f.course} onChange={set('course')} options={COURSE_NAMES} />}
        {has('batch') && <FilterSelect label="All batches" value={f.batch} onChange={set('batch')} options={data.batches.map(b => b.id)} />}
        {has('student') && <FilterSelect label="All students" value={f.student} onChange={set('student')} options={data.students.map(s => ({ value: s.id, label: s.name }))} />}
        {has('date') && (
          <>
            <label className="flex items-center gap-1.5 text-sm text-muted">
              {def.dateLabel ?? 'Date'}: from
              <input type="date" value={f.from} max={f.to || undefined} onChange={e => set('from')(e.target.value)} className={`${inputCls} !mt-0 w-auto`} />
            </label>
            <label className="flex items-center gap-1.5 text-sm text-muted">
              to
              <input type="date" value={f.to} min={f.from || undefined} onChange={e => set('to')(e.target.value)} className={`${inputCls} !mt-0 w-auto`} />
            </label>
          </>
        )}
        {filtersOn && <Button variant="ghost" onClick={() => setF(EMPTY_FILTERS)}>Clear filters</Button>}
      </div>

      <div className={`mb-5 grid grid-cols-2 gap-3 ${result.metrics.length > 4 ? 'lg:grid-cols-5' : 'lg:grid-cols-4'}`}>
        {result.metrics.map(m => (<Stat key={m.label} label={m.label} value={m.value} hint={m.hint} />))}
      </div>

      <div className="mb-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {result.charts.map(c => (<ReportChart key={c.title} spec={c} />))}
      </div>

      <DataTable rows={result.rows as { id: string }[]} columns={columns} pageSize={10} emptyTitle="No records match these filters" />
      <p className="mt-3 text-xs text-muted">{result.rows.length} record(s). Export CSV includes every row matching the filters, not only this page.</p>
    </>
  )
}