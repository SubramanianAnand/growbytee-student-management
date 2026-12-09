import { useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { X, Inbox } from 'lucide-react'

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ')
const variants = { primary: 'bg-brand text-white hover:bg-brand-dark', secondary: 'border border-slate-300 bg-white text-ink hover:bg-slate-50', danger: 'bg-rose-600 text-white hover:bg-rose-700', ghost: 'text-muted hover:bg-slate-100' }

export function Button({ variant = 'primary', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants }) {
  return <button {...p} className={cx('inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors disabled:opacity-50', variants[variant], className)} />
}

export const Card = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cx('rounded-xl border border-slate-200 bg-white p-5 shadow-sm', className)}>{children}</div>
const tones = { success: 'bg-emerald-50 text-emerald-700', warning: 'bg-amber-50 text-amber-700', danger: 'bg-rose-50 text-rose-700', info: 'bg-sky-50 text-sky-700', neutral: 'bg-slate-100 text-slate-700', brand: 'bg-brand-soft text-brand' }

export const Badge = ({ tone = 'neutral', children }: { tone?: keyof typeof tones; children: ReactNode }) =>
  <span className={cx('inline-block rounded-full px-2.5 py-0.5 text-xs font-medium', tones[tone])}>
    {children}
  </span>

export const PageHeader = ({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
    <div>
      <h1 className="text-xl font-semibold">
        {title}
      </h1>
      {subtitle && <p className="text-sm text-muted">
        {subtitle}
      </p>
      }
    </div>
    <div className="flex gap-2">
      {actions}
    </div>
  </div>
)

export const EmptyState = ({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) => (
  <div className="flex flex-col items-center gap-2 py-12 text-center">
    <Inbox className="h-8 w-8 text-slate-400" />
    <p className="font-medium">{title}</p>
    {hint && <p className="max-w-sm text-sm text-muted">{hint}</p>}
    {action}
  </div>
)

export const Spinner = () =>
  <div className="flex justify-center py-12" role="status" aria-label="Loading">
    <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand border-t-transparent" />
  </div>

export function Modal({ open, title, onClose, children, side }: { open: boolean; title: string; onClose: () => void; children: ReactNode; side?: boolean }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  return <div className="fixed inset-0 z-40 flex bg-slate-900/40" onClick={onClose}>
    <div role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}
      className={cx('flex max-h-full flex-col bg-white shadow-xl', side ? 'ml-auto h-full w-full max-w-lg' : 'm-auto w-full max-w-xl rounded-xl')}>
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
        <h2 className="font-semibold">
          {title}
        </h2>
        <button onClick={onClose} aria-label="Close" className="rounded p-1 hover:bg-slate-100">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="overflow-y-auto p-5">
        {children}
      </div>
    </div>
  </div>
}

export const ConfirmDialog = ({ open, message, onConfirm, onCancel, confirmLabel = 'Delete' }: { open: boolean; message: string; onConfirm: () => void; onCancel: () => void; confirmLabel?: string }) => (
  <Modal open={open} title="Please confirm" onClose={onCancel}>
    <p className="mb-5 text-sm text-muted">
      {message}
    </p>
    <div className="flex justify-end gap-2">
      <Button variant="secondary" onClick={onCancel}>
        Cancel
      </Button>
      <Button variant="danger" onClick={onConfirm}>
        {confirmLabel}
      </Button>
    </div>
  </Modal>
)

export const Pagination = ({ page, total, pageSize, onChange }: { page: number; total: number; pageSize: number; onChange: (p: number) => void }) => {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  return <div className="flex items-center justify-between pt-4 text-sm text-muted">
    <span>
      {total} records
    </span>
    <div className="flex items-center gap-2">
      <Button variant="secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Previous
      </Button>
      <span>Page {page} of {pages}</span>
      <Button variant="secondary" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Next
      </Button>
    </div>
  </div>
}
