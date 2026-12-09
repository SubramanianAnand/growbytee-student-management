import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { CheckCircle2, XCircle } from 'lucide-react'
type T = { id: number; msg: string; ok: boolean }
const Ctx = createContext<(msg: string, ok?: boolean) => void>(() => {})
// eslint-disable-next-line react-refresh/only-export-components
export const useToast = () => useContext(Ctx)
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<T[]>([])
  const push = useCallback((msg: string, ok = true) => { const id = Date.now() + Math.random(); setItems(i => [...i, { id, msg, ok }]); setTimeout(() => setItems(i => i.filter(t => t.id !== id)), 3500) }, [])
  return <Ctx.Provider value={push}>{children}
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2" role="status" aria-live="polite">
      {items.map(t => <div key={t.id} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm shadow-md">
        {t.ok ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <XCircle className="h-4 w-4 text-rose-600" />}{t.msg}</div>)}
    </div></Ctx.Provider>
}
