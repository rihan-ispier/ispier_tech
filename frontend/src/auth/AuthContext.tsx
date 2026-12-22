import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api, refreshSession, setAccessToken, setSessionLostHandler, type SessionResponse } from '../lib/api'
import type { Me } from '../lib/types'

interface AuthState {
  me: Me | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (b: { companyName: string; name: string; email: string; password: string }) => Promise<void>
  join: (b: { name: string; email: string; password: string; joinCode: string; role: 'member' | 'team_lead' | 'site_manager' | 'auditor' }) => Promise<SessionResponse>
  logout: () => Promise<void>
  reloadMe: () => Promise<void>
}
const Ctx = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null)
  const [loading, setLoading] = useState(true)
  const qc = useQueryClient()

  const reloadMe = useCallback(async () => { setMe(await api.get<Me>('/me')) }, [])
  const adopt = useCallback(async (s: SessionResponse) => { setAccessToken(s.accessToken); await reloadMe() }, [reloadMe])

  useEffect(() => {
    setSessionLostHandler(() => { setMe(null); qc.clear() })
    // Restore the session from the httpOnly refresh cookie.
    void refreshSession().then(async (s) => { if (s) await adopt(s) }).finally(() => setLoading(false))
  }, [adopt, qc])

  const value = useMemo<AuthState>(() => ({
    me, loading, reloadMe,
    login: async (email, password) => { await adopt(await api.post<SessionResponse>('/auth/login', { email, password }, false)) },
    register: async (b) => { await adopt(await api.post<SessionResponse>('/auth/register', b, false)) },
    join: async (b) => {
      const res = await api.post<SessionResponse>('/auth/join', b, false)
      await adopt(res)
      return res
    },
    logout: async () => {
      try { await api.post('/auth/logout', {}, false) } finally { setAccessToken(null); setMe(null); qc.clear() }
    },
  }), [me, loading, reloadMe, adopt, qc])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth(): AuthState {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAuth outside AuthProvider')
  return v
}
