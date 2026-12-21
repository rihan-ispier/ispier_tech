import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { Office } from '../lib/types'
import { useAuth } from './AuthContext'

interface OfficeState { offices: Office[]; office: Office | null; setOfficeId: (id: string) => void; loading: boolean; error: unknown }
const Ctx = createContext<OfficeState | null>(null)
const KEY = 'booking.office' // only a UI preference (an office id) - never a credential

function readPref(): string | null { try { return localStorage.getItem(KEY) } catch { return null } }
function writePref(v: string) { try { localStorage.setItem(KEY, v) } catch { /* storage unavailable: preference just won't persist */ } }

export function OfficeProvider({ children }: { children: ReactNode }) {
  const { me } = useAuth()
  const [id, setId] = useState<string | null>(readPref())
  const q = useQuery({ queryKey: ['offices'], queryFn: () => api.get<{ items: Office[] }>('/offices'), enabled: !!me })
  const offices = useMemo(() => (q.data?.items ?? []).filter((o) => o.isActive), [q.data])
  const office = offices.find((o) => o.id === id) ?? offices[0] ?? null
  useEffect(() => { if (office && office.id !== id) setId(office.id) }, [office, id])

  const value: OfficeState = {
    offices, office, loading: q.isLoading, error: q.error,
    setOfficeId: (v) => { setId(v); writePref(v) },
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useOffice(): OfficeState {
  const v = useContext(Ctx)
  if (!v) throw new Error('useOffice outside OfficeProvider')
  return v
}
