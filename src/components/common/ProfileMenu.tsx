import { useEffect, useRef, useState } from 'react'
import { ChevronDown, LogOut, RotateCcw } from 'lucide-react'
import { DEMO_USER, useAuth } from '../../app/AuthContext'
import { resetDemoData } from '../../services/demoData'
import { ConfirmDialog } from './ui'
import { createPortal } from 'react-dom'

export default function ProfileMenu() {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const item = 'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-50'

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className="flex items-center gap-1.5 rounded-lg p-1.5 hover:bg-slate-100"
      >
        <span className="grid h-7 w-7 place-items-center rounded-full bg-brand text-xs font-semibold text-white">{user?.[0]}</span>
        <ChevronDown className="hidden h-3.5 w-3.5 text-muted sm:block" />
      </button>

      {open && (
        <div role="menu" aria-label="Account" className="absolute right-0 top-full z-40 mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white shadow-lg">
          <div className="border-b border-slate-100 px-4 py-3">
            <p className="text-sm font-semibold">{user}</p>
            <p className="truncate text-xs text-muted">{DEMO_USER.email}</p>
            <span className="mt-2 inline-block rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">Demo account</span>
          </div>
          <div className="p-1">
            <button role="menuitem" className={item} onClick={() => { setOpen(false); setConfirming(true) }}>
              <RotateCcw className="h-4 w-4 text-muted" /> Reset demo data
            </button>
            <button role="menuitem" className={item} onClick={logout}>
              <LogOut className="h-4 w-4 text-muted" /> Sign out
            </button>
          </div>
          <p className="border-t border-slate-100 px-4 py-2 text-xs text-muted">Demo only: there is no real sign-in. Data is kept in this browser.</p>
        </div>
      )}

      {confirming && createPortal(
        <ConfirmDialog
          open={confirming}
          confirmLabel="Reset data"
          message="Reset all demo data to the original sample records? Everything you added or changed will be lost. You stay signed in."
          onConfirm={() => {
            resetDemoData()
            window.location.reload()
          }}
          onCancel={() => setConfirming(false)}
        />,
        document.body
      )}
    </div>
  )
}