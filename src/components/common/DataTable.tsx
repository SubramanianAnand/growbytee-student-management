import { useMemo, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { EmptyState, Pagination, Spinner } from './ui'

export interface Column<T> {
  key: string
  header: string
  render?: (row: T) => ReactNode
  sort?: (row: T) => string | number
  className?: string
}

interface Props<T> {
  rows: T[]
  columns: Column<T>[]
  loading?: boolean
  pageSize?: number
  emptyTitle?: string
  emptyHint?: string
}

export function DataTable<T extends { id: string }>({
  rows,
  columns,
  loading,
  pageSize = 8,
  emptyTitle = 'No records found',
  emptyHint = 'Try changing the search or filters.',
}: Props<T>) {
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null)
  const [page, setPage] = useState(1)

  const sorted = useMemo(() => {
    const col = columns.find(c => c.key === sort?.key)
    if (!sort || !col?.sort) return rows
    const get = col.sort
    return [...rows].sort((a, b) => {
      const x = get(a)
      const y = get(b)
      return (x < y ? -1 : x > y ? 1 : 0) * sort.dir
    })
  }, [rows, columns, sort])

  // Clamp the page so a filter that shrinks the list never leaves us on an empty page
  const pages = Math.max(1, Math.ceil(sorted.length / pageSize))
  const current = Math.min(page, pages)
  const visible = sorted.slice((current - 1) * pageSize, current * pageSize)

  // Click cycles: ascending -> descending -> no sort
  const toggle = (key: string) =>
    setSort(s => (!s || s.key !== key ? { key, dir: 1 } : s.dir === 1 ? { key, dir: -1 } : null))

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      {loading ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <EmptyState title={emptyTitle} hint={emptyHint} />
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-muted">
                <tr>
                  {columns.map(c => {
                    const active = sort?.key === c.key
                    return (
                      <th
                        key={c.key}
                        scope="col"
                        aria-sort={active ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}
                        className={`whitespace-nowrap px-4 py-3 font-medium ${c.className ?? ''}`}
                      >
                        {c.sort ? (
                          <button onClick={() => toggle(c.key)} className="inline-flex items-center gap-1 hover:text-ink">
                            {c.header}
                            {active ? (
                              sort.dir === 1 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                            ) : (
                              <ArrowUpDown className="h-3 w-3 opacity-40" />
                            )}
                          </button>
                        ) : (
                          c.header
                        )}
                      </th>
                    )
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map(r => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    {columns.map(c => (
                      <td key={c.key} className={`px-4 py-3 align-middle ${c.className ?? ''}`}>
                        {c.render ? c.render(r) : String((r as unknown as Record<string, unknown>)[c.key] ?? '')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 pb-4">
            <Pagination page={current} total={sorted.length} pageSize={pageSize} onChange={setPage} />
          </div>
        </>
      )}
    </div>
  )
}