import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, EmptyState } from '../common/ui'
import { inr } from '../../utils/format'
import type { ChartSpec } from '../../types/reports'

const PALETTE = ['#4F46E5', '#0D9488', '#D97706', '#0284C7', '#E11D48', '#059669', '#7C3AED']

export default function ReportChart({ spec }: { spec: ChartSpec }) {
  const series = spec.series ?? [{ key: 'value', label: spec.title }]
  const fmt = (v: unknown) => (spec.money ? inr(Number(v)) : String(v))
  const axis = (v: number) => (spec.money ? (v >= 1000 ? `₹${v / 1000}k` : `₹${v}`) : String(v))
  const hasData = spec.data.length > 0

  return (
    <Card>
      <h2 className="mb-3 text-sm font-semibold">{spec.title}</h2>
      {!hasData ? (
        <EmptyState title="No data for these filters" />
      ) : (
        <div className="h-60">
          <ResponsiveContainer width="100%" height="100%">
            {spec.kind === 'pie' ? (
              <PieChart>
                <Pie data={spec.data.map((d, i) => ({ ...d, fill: PALETTE[i % PALETTE.length] }))} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} />
                <Tooltip formatter={v => fmt(v)} />
                <Legend />
              </PieChart>
            ) : spec.kind === 'line' ? (
              <LineChart data={spec.data}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tickFormatter={axis} allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip formatter={v => fmt(v)} />
                {series.length > 1 && <Legend />}
                {series.map((s, i) => (
                  <Line key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={PALETTE[i % PALETTE.length]} strokeWidth={2} />
                ))}
              </LineChart>
            ) : (
              <BarChart data={spec.data}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tickFormatter={axis} allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip formatter={v => fmt(v)} />
                {series.length > 1 && <Legend />}
                {series.map((s, i) => (
                  <Bar key={s.key} dataKey={s.key} name={s.label} fill={PALETTE[i % PALETTE.length]} radius={[4, 4, 0, 0]} />
                ))}
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
      {spec.note && <p className="mt-2 text-xs text-muted">{spec.note}</p>}
    </Card>
  )
}