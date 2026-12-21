import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { useOffice } from '../auth/OfficeContext'
import { ROLE_LABEL, type Role } from '../lib/types'
import { zoneAbbr } from '../lib/time'
import { cx } from './ui'

interface NavItem { to: string; label: string; roles?: Role[]; icon: string }
const NAV: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: '◧' },
  { to: '/offices', label: 'Offices', icon: '⌂' },
  { to: '/rooms', label: 'Rooms', icon: '▦' },
  { to: '/equipment', label: 'Equipment', icon: '⚙' },
  { to: '/bookings', label: 'My bookings', icon: '☰', roles: ['member', 'team_lead', 'site_manager', 'admin'] },
  { to: '/approvals', label: 'Approvals', icon: '✓', roles: ['site_manager', 'admin', 'auditor'] },
  { to: '/resources', label: 'Resources', icon: '▤', roles: ['admin', 'site_manager', 'auditor'] },
  { to: '/users', label: 'Users', icon: '☺', roles: ['admin', 'auditor'] },
  { to: '/audit', label: 'Audit logs', icon: '≣', roles: ['admin', 'auditor'] },
  { to: '/settings', label: 'Settings', icon: '⚑' },
]

export default function Layout() {
  const { me, logout } = useAuth()
  const { offices, office, setOfficeId } = useOffice()
  const [open, setOpen] = useState(false)
  const loc = useLocation()
  if (!me) return null
  const items = NAV.filter((n) => !n.roles || n.roles.includes(me.role))

  const sidebar = (
    <nav aria-label="Main" className="flex h-full w-64 flex-col border-r border-zinc-200 bg-zinc-100/70">
      <div className="flex items-center gap-2 px-4 py-4">
        <span className="grid size-7 place-items-center rounded-lg bg-brand-600 text-sm font-bold text-white">S</span>
        <span className="text-sm font-semibold tracking-tight">Spaces</span>
      </div>
      <div className="px-3 pb-3">
        <label className="mb-1 block px-1 text-[11px] font-medium uppercase tracking-wide text-zinc-500">Office</label>
        <select aria-label="Active office" value={office?.id ?? ''} onChange={(e) => setOfficeId(e.target.value)}
          className="w-full rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm">
          {offices.length === 0 && <option value="">No offices yet</option>}
          {offices.map((o) => <option key={o.id} value={o.id}>{o.name} · {zoneAbbr(o.timezone)}</option>)}
        </select>
      </div>
      <ul className="flex-1 space-y-0.5 overflow-y-auto px-3">
        {items.map((n) => (
          <li key={n.to}>
            <NavLink to={n.to} end={n.to === '/'} onClick={() => setOpen(false)}
              className={({ isActive }) => cx('flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm transition', isActive ? 'bg-brand-50 font-medium text-brand-700 ring-1 ring-brand-200' : 'text-zinc-600 hover:bg-zinc-200/60')}>
              <span aria-hidden className="w-4 text-center text-zinc-400">{n.icon}</span>{n.label}
            </NavLink>
          </li>
        ))}
      </ul>
      <div className="border-t border-zinc-200 p-3">
        <p className="truncate text-sm font-medium">{me.name}</p>
        <p className="truncate text-xs text-zinc-500">{ROLE_LABEL[me.role]} · {me.email}</p>
        <button onClick={() => void logout()} className="mt-2 text-xs font-medium text-zinc-600 underline-offset-2 hover:underline">Sign out</button>
      </div>
    </nav>
  )

  return (
    <div className="flex h-full">
      <aside className="hidden lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-zinc-900/40" onClick={() => setOpen(false)} />
          <div className="relative h-full w-64 shadow-xl">{sidebar}</div>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-zinc-200 bg-white px-4 py-2.5 lg:hidden">
          <button aria-label="Open menu" onClick={() => setOpen(true)} className="rounded p-1.5 text-lg hover:bg-zinc-100">☰</button>
          <span className="text-sm font-semibold">Spaces</span>
          {office && <span className="ml-auto truncate text-xs text-zinc-500">{office.name}</span>}
        </header>
        <main key={loc.pathname} className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8"><Outlet /></div>
        </main>
      </div>
    </div>
  )
}
