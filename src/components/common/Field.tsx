import { forwardRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { Search } from 'lucide-react'

// eslint-disable-next-line react-refresh/only-export-components
export const inputCls =
  'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm placeholder:text-slate-400 disabled:bg-slate-100 aria-[invalid=true]:border-rose-500'

type Option = string | { value: string; label: string }
type Base = { label: string; error?: string }

function Wrap({ label, error, children }: Base & { children: ReactNode }) {
  return (
    <label className="block text-sm font-medium">
      {label}
      {children}
      {error && (
        <span role="alert" className="mt-1 block text-xs font-normal text-rose-600">
          {error}
        </span>
      )}
    </label>
  )
}

function renderOptions(options: readonly Option[]) {
  return options.map(o =>
    typeof o === 'string' ? (
      <option key={o} value={o}>{o}</option>
    ) : (
      <option key={o.value} value={o.value}>{o.label}</option>
    ),
  )
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & Base>(
  ({ label, error, className, ...rest }, ref) => (
    <Wrap label={label} error={error}>
      <input ref={ref} aria-invalid={!!error} className={`${inputCls} ${className ?? ''}`} {...rest} />
    </Wrap>
  ),
)
Input.displayName = 'Input'

export const Select = forwardRef<
  HTMLSelectElement,
  SelectHTMLAttributes<HTMLSelectElement> & Base & { options: readonly Option[]; placeholder?: string }
>(({ label, error, options, placeholder, className, ...rest }, ref) => (
  <Wrap label={label} error={error}>
    <select ref={ref} aria-invalid={!!error} className={`${inputCls} ${className ?? ''}`} {...rest}>
      <option value="">{placeholder ?? 'Select…'}</option>
      {renderOptions(options)}
    </select>
  </Wrap>
))
Select.displayName = 'Select'

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & Base>(
  ({ label, error, className, ...rest }, ref) => (
    <Wrap label={label} error={error}>
      <textarea ref={ref} rows={3} aria-invalid={!!error} className={`${inputCls} ${className ?? ''}`} {...rest} />
    </Wrap>
  ),
)
Textarea.displayName = 'Textarea'

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative min-w-[14rem] flex-1">
      <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
      <input
        type="search"
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={e => onChange(e.target.value)}
        className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-8 pr-3 text-sm placeholder:text-slate-400"
      />
    </div>
  )
}

export function FilterSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: readonly Option[] }) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={e => onChange(e.target.value)}
      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
    >
      <option value="">{label}</option>
      {renderOptions(options)}
    </select>
  )
}