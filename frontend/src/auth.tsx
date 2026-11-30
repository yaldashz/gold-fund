import { createContext, ReactNode, useContext, useEffect, useState } from 'react'
import { api } from './api'
export type Role = 'super' | 'admin' | 'operator' | 'readonly'
type U = { username: string; role: Role }
const Ctx = createContext<{ user: U | null; loading: boolean; login: (u: string, p: string) => Promise<void>; logout: () => void }>(null!)
export const useAuth = () => useContext(Ctx)
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<U | null>(null); const [loading, setLoading] = useState(!!localStorage.getItem('access'))
  useEffect(() => { if (loading) api.get('/auth/me/').then(r => setUser(r.data)).catch(() => localStorage.clear()).finally(() => setLoading(false)) }, [])
  const login = async (username: string, password: string) => {
    const { data } = await api.post('/auth/login/', { username, password })
    localStorage.setItem('access', data.access); localStorage.setItem('refresh', data.refresh)
    setUser((await api.get('/auth/me/')).data)
  }
  const logout = () => { localStorage.clear(); setUser(null) }
  return <Ctx.Provider value={{ user, loading, login, logout }}>{children}</Ctx.Provider>
}
export const canCreate = (u: U | null) => !!u && u.role !== 'readonly'
export const canEdit = (u: U | null) => !!u && (u.role === 'admin' || u.role === 'super')
