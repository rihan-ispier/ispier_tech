import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  Building2, CalendarDays, CheckSquare, ClipboardList, DoorOpen, FileText,
  Layers, LayoutDashboard, LogOut, Menu, Moon, PanelLeftClose, PanelLeftOpen,
  Settings, Sun, Users, Wrench, X,
} from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { useOffice } from '../auth/OfficeContext'
import { BRAND_NAME } from '../lib/brand'
import { useTheme } from '../lib/theme'
import { nowIn, zoneAbbr } from '../lib/time'
import { ROLE_LABEL, type Role } from '../lib/types'
import { cx } from './ui'

interface NavItem {
  to: string
  label: string
  roles?: Role[]
  icon: React.ComponentType<{ className?: string }>
  group: 'Workspace' | 'Manage' | 'Admin'
}

const NAV: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, group: 'Workspace' },
  { to: '/rooms', label: 'Rooms', icon: DoorOpen, group: 'Workspace' },
  { to: '/equipment', label: 'Equipment', icon: Wrench, group: 'Workspace' },
  { to: '/bookings', label: 'My bookings', icon: CalendarDays, roles: ['member', 'team_lead', 'site_manager', 'admin'], group: 'Workspace' },
  { to: '/offices', label: 'Offices', icon: Building2, group: 'Manage' },
  { to: '/approvals', label: 'Approvals', icon: CheckSquare, roles: ['site_manager', 'admin', 'auditor'], group: 'Manage' },
  { to: '/resources', label: 'Resources', icon: Layers, roles: ['admin', 'site_manager', 'auditor'], group: 'Manage' },
  { to: '/users', label: 'Users', icon: Users, roles: ['admin', 'auditor'], group: 'Admin' },
  { to: '/audit', label: 'Audit logs', icon: FileText, roles: ['admin', 'auditor'], group: 'Admin' },
  { to: '/settings', label: 'Settings', icon: Settings, group: 'Admin' },
]

const COLLAPSE_KEY = 'ispier.sidebar.collapsed'
function readCollapsed(): boolean {
  try { return localStorage.getItem(COLLAPSE_KEY) === '1' } catch { return false }
}

export default function Layout() {
  const { me, logout } = useAuth()
  const { offices, office, setOfficeId } = useOffice()
  const { theme, toggle: toggleTheme } = useTheme()
  const [open, setOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const loc = useLocation()
  if (!me) return null

  const items = NAV.filter((n) => !n.roles || n.roles.includes(me.role))
  const groups = (['Workspace', 'Manage', 'Admin'] as const)
    .map((g) => ({ name: g, items: items.filter((i) => i.group === g) }))
    .filter((g) => g.items.length > 0)

  const currentNav = items.find((i) => (i.to === '/' ? loc.pathname === '/' : loc.pathname.startsWith(i.to)))
  const initials = me.name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase()

  const toggleCollapse = () => {
    setCollapsed((c) => {
      const next = !c
      try { localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0') } catch { /* ignore */ }
      return next
    })
  }

  const renderSidebar = (isMobile = false) => {
    const narrow = collapsed && !isMobile
    return (
      <nav aria-label="Main" className={cx('flex h-full flex-col border-r border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900', narrow ? 'w-16' : 'w-64')}>
        <div className={cx('flex items-center justify-between px-4 py-4', narrow && 'justify-center px-2')}>
          <Link to="/" className="flex items-center gap-2.5" onClick={() => setOpen(false)}>
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-600 text-sm font-bold text-white shadow-sm">
              I
            </span>
            {!narrow && <span className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">{BRAND_NAME}</span>}
          </Link>
          {isMobile ? (
            <button aria-label="Close menu" onClick={() => setOpen(false)} className="rounded-md p-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800">
              <X className="size-4" />
            </button>
          ) : (
            !narrow && (
              <button aria-label="Collapse sidebar" onClick={toggleCollapse} className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800">
                <PanelLeftClose className="size-4" />
              </button>
            )
          )}
        </div>

        {narrow && !isMobile && (
          <div className="mb-2 flex justify-center">
            <button aria-label="Expand sidebar" onClick={toggleCollapse} className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800">
              <PanelLeftOpen className="size-4" />
            </button>
          </div>
        )}

        {!narrow && (
          <div className="px-3 pb-3">
            <label className="mb-1 block px-1 text-[11px] font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Office</label>
            <select
              aria-label="Active office"
              value={office?.id ?? ''}
              onChange={(e) => setOfficeId(e.target.value)}
              className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            >
              {offices.length === 0 && <option value="">No offices yet</option>}
              {offices.map((o) => <option key={o.id} value={o.id}>{o.name} · {zoneAbbr(o.timezone)}</option>)}
            </select>
          </div>
        )}

        <div className="flex-1 space-y-4 overflow-y-auto px-3 py-1">
          {groups.map((g) => (
            <div key={g.name}>
              {!narrow && (
                <p className="mb-1 px-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                  {g.name}
                </p>
              )}
              <ul className="space-y-0.5">
                {g.items.map((n) => {
                  const Icon = n.icon
                  return (
                    <li key={n.to}>
                      <NavLink
                        to={n.to}
                        end={n.to === '/'}
                        title={narrow ? n.label : undefined}
                        onClick={() => setOpen(false)}
                        className={({ isActive }) =>
                          cx(
                            'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition',
                            narrow && 'justify-center px-2',
                            isActive
                              ? 'bg-brand-50 font-medium text-brand-700 ring-1 ring-brand-200 dark:bg-brand-900/40 dark:text-brand-200 dark:ring-brand-700/60'
                              : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100',
                          )
                        }
                      >
                        <Icon className="size-4 shrink-0" />
                        {!narrow && <span>{n.label}</span>}
                      </NavLink>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>

        <div className={cx('border-t border-zinc-200 p-3 dark:border-zinc-800', narrow && 'flex justify-center')}>
          {narrow ? (
            <button
              aria-label="Sign out"
              title="Sign out"
              onClick={() => void logout()}
              className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800"
            >
              <LogOut className="size-4" />
            </button>
          ) : (
            <>
              <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">{me.name}</p>
              <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{ROLE_LABEL[me.role]} · {me.email}</p>
              <button
                onClick={() => void logout()}
                className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              >
                <LogOut className="size-3.5" /> Sign out
              </button>
            </>
          )}
        </div>
      </nav>
    )
  }

  return (
    <div className="flex h-full bg-zinc-50 dark:bg-zinc-950">
      <aside className="hidden lg:block">{renderSidebar(false)}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-zinc-900/40 backdrop-blur-xs" onClick={() => setOpen(false)} />
          <div className="relative h-full w-64 shadow-xl">{renderSidebar(true)}</div>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-zinc-200 bg-white/90 px-4 py-2.5 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/90 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              aria-label="Open menu"
              onClick={() => setOpen(true)}
              className="rounded-lg p-1.5 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800 lg:hidden"
            >
              <Menu className="size-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-zinc-400 dark:text-zinc-500 sm:inline">{BRAND_NAME}</span>
              <span className="hidden text-zinc-300 dark:text-zinc-700 sm:inline">/</span>
              <span className="truncate font-semibold text-zinc-900 dark:text-zinc-100">{currentNav?.label ?? 'Workspace'}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {office && (
              <span className="hidden items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 sm:inline-flex">
                <ClipboardList className="size-3.5 text-brand-600 dark:text-brand-400" />
                {office.name} · {nowIn(office.timezone)} {zoneAbbr(office.timezone)}
              </span>
            )}
            <button
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              onClick={toggleTheme}
              className="rounded-lg border border-zinc-200 bg-white p-1.5 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
            >
              {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>
            <div className="relative">
              <button
                aria-label="User menu"
                aria-expanded={userMenuOpen}
                onClick={() => setUserMenuOpen((v) => !v)}
                className="flex items-center gap-2 rounded-full border border-zinc-200 bg-white py-1 pl-1 pr-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
              >
                <span className="grid size-6 place-items-center rounded-full bg-brand-600 text-[11px] font-semibold text-white">
                  {initials}
                </span>
                <span className="hidden sm:inline">{me.name.split(' ')[0]}</span>
              </button>
              {userMenuOpen && (
                <div
                  className="absolute right-0 mt-1.5 w-48 rounded-xl border border-zinc-200 bg-white p-1.5 shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
                  onMouseLeave={() => setUserMenuOpen(false)}
                >
                  <div className="border-b border-zinc-100 px-2.5 py-1.5 dark:border-zinc-800">
                    <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">{me.name}</p>
                    <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">{ROLE_LABEL[me.role]}</p>
                  </div>
                  <Link
                    to="/settings"
                    onClick={() => setUserMenuOpen(false)}
                    className="mt-1 flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    <Settings className="size-3.5" /> Settings
                  </Link>
                  <button
                    onClick={() => { setUserMenuOpen(false); void logout() }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                  >
                    <LogOut className="size-3.5" /> Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main key={loc.pathname} className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8"><Outlet /></div>
        </main>
      </div>
    </div>
  )
}
