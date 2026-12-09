import { Fragment, useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, X } from 'lucide-react'
import { batchService } from '../../services/batchService'
import { employeeService } from '../../services/employeeService'
import { studentService } from '../../services/studentService'
import { walkinService } from '../../services/walkinService'
import type { Batch, Employee, Student, WalkIn } from '../../types'

interface Hit {
  key: string
  group: string
  title: string
  sub: string
  to: string
}
type Data = [Student[], Batch[], WalkIn[], Employee[]]

const loadAll = () => Promise.all([studentService.getAll(), batchService.getAll(), walkinService.getAll(), employeeService.getAll()])
const MAX = 5

function search(data: Data, q: string): Hit[] {
  const needle = q.trim().toLowerCase()
  const has = (...fields: string[]) => fields.some(x => x.toLowerCase().includes(needle))
  const [students, batches, walkins, employees] = data
  return [
    ...students.filter(s => has(s.name, s.id, s.mobile, s.email, s.course)).slice(0, MAX)
      .map(s => ({ key: s.id, group: 'Students', title: s.name, sub: `${s.id} · ${s.course}`, to: `/students/${s.id}` })),
    ...batches.filter(b => has(b.id, b.name, b.course)).slice(0, MAX)
      .map(b => ({ key: b.id, group: 'Batches', title: b.name, sub: `${b.id} · ${b.course}`, to: `/batches?q=${encodeURIComponent(b.id)}` })),
    ...walkins.filter(w => has(w.name, w.mobile, w.email, w.course)).slice(0, MAX)
      .map(w => ({ key: w.id, group: 'Enquiries', title: w.name, sub: `${w.course} · ${w.status}`, to: `/walk-ins?q=${encodeURIComponent(w.name)}` })),
    ...employees.filter(e => has(e.name, e.id, e.email, e.type)).slice(0, MAX)
      .map(e => ({ key: e.id, group: 'Employees', title: e.name, sub: `${e.type} · ${e.id}`, to: `/employees?q=${encodeURIComponent(e.name)}` })),
  ]
}

export default function GlobalSearch() {
  const nav = useNavigate()
  const uid = useId()
  const [q, setQ] = useState('')
  const [data, setData] = useState<Data | null>(null)
  const [failed, setFailed] = useState(false)
  const [open, setOpen] = useState(false)
  const [mobile, setMobile] = useState(false)
  const [active, setActive] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const needle = q.trim()
  const ready = needle.length >= 2
  const hits = data && ready ? search(data, needle) : []
  const showPanel = open && ready

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) {
        setOpen(false)
        setMobile(false)
      }
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const focusLoad = () => {
    setOpen(true)
    setFailed(false)
    loadAll().then(setData).catch(() => setFailed(true))
  }

  const close = () => {
    setOpen(false)
    setMobile(false)
    inputRef.current?.blur()
  }

  const pick = (h: Hit) => {
    nav(h.to)
    setQ('')
    close()
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive(i => Math.min(i + 1, hits.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive(i => Math.max(i - 1, 0))
    } else if (e.key === 'Enter' && hits[active]) {
      e.preventDefault()
      pick(hits[active])
    } else if (e.key === 'Escape') {
      close()
    }
  }

  return (
    <div ref={rootRef} className="ml-auto">
      <button
        aria-label="Search"
        onClick={() => {
          setMobile(true)
          setTimeout(() => inputRef.current?.focus(), 0)
        }}
        className="rounded p-2 hover:bg-slate-100 md:hidden"
      >
        <Search className="h-4 w-4" />
      </button>

      <div
        className={`${mobile ? 'fixed inset-x-0 top-14 z-30 flex items-center gap-2 border-b border-slate-200 bg-white p-3' : 'hidden'} md:relative md:inset-auto md:z-auto md:block md:w-72 md:border-0 md:bg-transparent md:p-0`}
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
          <input
            ref={inputRef}
            type="search"
            role="combobox"
            aria-label="Search students, batches, enquiries and employees"
            aria-expanded={showPanel && hits.length > 0}
            aria-controls={`${uid}-list`}
            aria-activedescendant={hits.length ? `${uid}-opt-${active}` : undefined}
            aria-autocomplete="list"
            autoComplete="off"
            placeholder="Search students, batches…"
            value={q}
            onChange={e => {
              setQ(e.target.value)
              setActive(0)
            }}
            onFocus={focusLoad}
            onKeyDown={onKeyDown}
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-8 pr-3 text-sm"
          />

          {showPanel && (
            <div className="absolute left-0 right-0 top-full z-40 mt-1 max-h-96 overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
              {failed ? (
                <p role="status" className="px-3 py-4 text-sm text-muted">Search is unavailable. Refresh the page and try again.</p>
              ) : !data ? (
                <p role="status" className="px-3 py-4 text-sm text-muted">Searching…</p>
              ) : hits.length === 0 ? (
                <p role="status" className="px-3 py-4 text-sm text-muted">No matches for “{needle}”.</p>
              ) : (
                <ul id={`${uid}-list`} role="listbox" aria-label="Search results">
                  {hits.map((h, i) => (
                    <Fragment key={`${h.group}-${h.key}`}>
                      {(i === 0 || hits[i - 1].group !== h.group) && (
                        <li role="presentation" className="px-3 pb-1 pt-2 text-xs font-medium text-muted">{h.group}</li>
                      )}
                      <li
                        id={`${uid}-opt-${i}`}
                        role="option"
                        aria-selected={i === active}
                        onMouseDown={e => {
                          e.preventDefault() // keep focus so the click is not lost to a blur
                          pick(h)
                        }}
                        onMouseEnter={() => setActive(i)}
                        className={`cursor-pointer px-3 py-2 ${i === active ? 'bg-brand-soft' : ''}`}
                      >
                        <p className="truncate text-sm font-medium">{h.title}</p>
                        <p className="truncate text-xs text-muted">{h.sub}</p>
                      </li>
                    </Fragment>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
        {mobile && (
          <button aria-label="Close search" onClick={close} className="rounded p-2 hover:bg-slate-100 md:hidden">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  )
}