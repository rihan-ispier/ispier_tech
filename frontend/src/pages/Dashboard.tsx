import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { CalendarDays, CheckSquare, Clock, DoorOpen, Users, Wrench } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { useOffice } from '../auth/OfficeContext'
import { Badge, Card, EmptyState, ErrorState, Loading, PageHeader, statusTone } from '../components/ui'
import { api } from '../lib/api'
import { fmtRange, hours, todayIn, untilExpiry } from '../lib/time'
import { ROLE_LABEL, type AppUser, type AuditItem, type Booking, type Equipment, type Paged, type Room, type Usage } from '../lib/types'

function Stat({ label, value, to, hint, icon: Icon }: { label: string; value: string | number; to?: string; hint?: string; icon?: React.ComponentType<{ className?: string }> }) {
  const inner = (
    <Card className="p-4 transition hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">{label}</p>
        {Icon && <Icon className="size-4 text-brand-600 dark:text-brand-400" />}
      </div>
      <p className="mt-1.5 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{hint}</p>}
    </Card>
  )
  return to ? <Link to={to}>{inner}</Link> : inner
}

function UpcomingList() {
  const q = useQuery({
    queryKey: ['bookings', 'upcoming-5'],
    queryFn: () => api.get<Paged<Booking>>('/bookings', { scope: 'mine', when: 'upcoming', status: 'pending,confirmed', order: 'asc', pageSize: 5 }),
  })
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  if (!q.data?.items.length) return <EmptyState title="Nothing booked" hint="Your upcoming bookings will appear here." />
  return (
    <ul className="divide-y divide-zinc-100">
      {q.data.items.map((b) => (
        <li key={b.id} className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-zinc-900">{b.title}</p>
            <p className="truncate text-xs text-zinc-500">{b.resourceName} · {b.officeName} · {fmtRange(b.startsAt, b.endsAt, b.timezone)}</p>
          </div>
          <Badge tone={statusTone(b.status)}>{b.status}</Badge>
        </li>
      ))}
    </ul>
  )
}

export default function Dashboard() {
  const { me } = useAuth()
  const { office } = useOffice()
  const role = me!.role
  const approver = role === 'site_manager' || role === 'admin'

  const rooms = useQuery({
    queryKey: ['rooms', office?.id, 'dash'],
    enabled: !!office,
    queryFn: () => api.get<{ items: Room[] }>('/rooms', { officeId: office!.id, includeInactive: true }),
  })
  const equipment = useQuery({
    queryKey: ['equipment', office?.id, 'dash'],
    enabled: !!office,
    queryFn: () => api.get<{ items: Equipment[] }>('/equipment', { officeId: office!.id, includeInactive: true }),
  })
  const myUpcoming = useQuery({
    queryKey: ['bookings', 'upcoming-count'],
    enabled: role !== 'auditor',
    queryFn: () => api.get<Paged<Booking>>('/bookings', { scope: 'mine', when: 'upcoming', status: 'pending,confirmed', pageSize: 1 }),
  })
  const usage = useQuery({
    queryKey: ['usage', office?.id],
    enabled: role === 'member' && !!office,
    queryFn: () => api.get<Usage>('/bookings/usage', { officeId: office!.id, date: todayIn(office!.timezone) }),
  })
  const pending = useQuery({
    queryKey: ['approvals', 'pending-count'],
    enabled: approver || role === 'auditor',
    queryFn: () => api.get<Paged<Booking>>('/approvals', { status: 'pending', pageSize: 5 }),
  })
  const users = useQuery({
    queryKey: ['users', 'count'],
    enabled: role === 'admin' || role === 'auditor',
    queryFn: () => api.get<Paged<AppUser>>('/users', { pageSize: 1 }),
  })
  const audit = useQuery({
    queryKey: ['audit', 'recent'],
    enabled: role === 'auditor',
    queryFn: () => api.get<Paged<AuditItem>>('/audit-logs', { pageSize: 8 }),
  })

  const totalRooms = rooms.data?.items.length ?? '—'
  const availableRooms = rooms.data ? rooms.data.items.filter((r) => r.isActive).length : '—'
  const totalEquipment = equipment.data?.items.length ?? '—'

  return (
    <>
      <PageHeader
        title={`Hello, ${me!.name.split(' ')[0]}`}
        subtitle={<>Signed in as <Badge tone="indigo">{ROLE_LABEL[role]}</Badge>{office && <> · working in {office.name}</>}</>}
      />

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
        <Stat icon={DoorOpen} label="Total rooms" value={totalRooms} to="/rooms" hint={office ? `${availableRooms} available in ${office.name}` : undefined} />
        <Stat icon={Wrench} label="Total equipment" value={totalEquipment} to="/equipment" hint="Inventory in active office" />
        {role !== 'auditor' && (
          <Stat icon={CalendarDays} label="My upcoming" value={myUpcoming.data?.total ?? '—'} to="/bookings" hint="Pending & confirmed" />
        )}
        {(approver || role === 'auditor') && (
          <Stat icon={CheckSquare} label="Pending approvals" value={pending.data?.total ?? '—'} to="/approvals" hint="24h hold window" />
        )}
        {role === 'member' && usage.data && usage.data.limitSeconds !== null && (
          <Stat icon={Clock} label="Weekly allowance" value={`${hours(usage.data.usedSeconds)} / ${hours(usage.data.limitSeconds)}`} hint="Mon–Sun, office time" />
        )}
        {(role === 'admin' || role === 'auditor') && (
          <Stat icon={Users} label="Users" value={users.data?.total ?? '—'} to="/users" />
        )}
      </div>

      {role !== 'auditor' && (
        <Card className="mb-6">
          <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3">
            <h2 className="text-sm font-semibold text-zinc-900">Upcoming reservations</h2>
            <Link className="text-xs font-medium text-brand-700 hover:underline" to="/bookings">View all</Link>
          </div>
          <UpcomingList />
        </Card>
      )}

      {approver && (
        <Card className="mb-6">
          <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3">
            <h2 className="text-sm font-semibold text-zinc-900">Requests needing a decision</h2>
            <Link className="text-xs font-medium text-brand-700 hover:underline" to="/approvals">Open queue</Link>
          </div>
          {pending.isLoading ? (
            <Loading />
          ) : pending.error ? (
            <ErrorState error={pending.error} />
          ) : !pending.data?.items.length ? (
            <EmptyState title="All caught up" hint="No requests are waiting for approval." />
          ) : (
            <ul className="divide-y divide-zinc-100">
              {pending.data.items.map((b) => (
                <li key={b.id} className="px-4 py-3 text-sm">
                  <span className="font-medium">{b.resourceName}</span> · {b.user.name}
                  <span className="block text-xs text-zinc-500">{fmtRange(b.startsAt, b.endsAt, b.timezone)} · {untilExpiry(b.expiresAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {role === 'auditor' && (
        <Card>
          <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3">
            <h2 className="text-sm font-semibold text-zinc-900">Recent activity</h2>
            <Link className="text-xs font-medium text-brand-700 hover:underline" to="/audit">Audit logs</Link>
          </div>
          {audit.isLoading ? (
            <Loading />
          ) : audit.error ? (
            <ErrorState error={audit.error} />
          ) : (
            <ul className="divide-y divide-zinc-100">
              {audit.data?.items.map((a) => (
                <li key={a.id} className="flex justify-between gap-3 px-4 py-2.5 text-sm">
                  <span className="font-mono text-xs">{a.action}</span>
                  <span className="text-xs text-zinc-500">{a.actor?.name ?? 'system'} · {new Date(a.createdAt).toLocaleString()}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </>
  )
}
