import { createContext, useContext, useState, type ReactNode } from 'react'
// eslint-disable-next-line react-refresh/only-export-components
export const DEMO_USER = { email: 'admin@growbytee.demo', password: 'Admin@123', name: 'Academy Admin' }
interface Ctx { user: string | null; login: (e: string, p: string) => boolean; logout: () => void }
const AuthCtx = createContext<Ctx>(null!)
// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthCtx)
/** DEMO ONLY: no real security. A flag in localStorage stands in for a session. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<string | null>(() => localStorage.getItem('gb:session'))
  const login = (e: string, p: string) => { if (e === DEMO_USER.email && p === DEMO_USER.password) { localStorage.setItem('gb:session', DEMO_USER.name); setUser(DEMO_USER.name); return true } return false }
  const logout = () => { localStorage.removeItem('gb:session'); setUser(null) }
  return <AuthCtx.Provider value={{ user, login, logout }}>{children}</AuthCtx.Provider>
}
