import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/AuthContext'
import { Badge, Button, Card, EmptyState, ErrorState, InlineError, Loading, Modal, PageHeader, Pagination, Tabs, statusTone, useToast } from '../components/ui'
import { api } from '../lib/api'
import { fmtRange, untilExpiry } from '../lib/time'
import type { Booking, Paged } from '../lib/types'

type Tab = 'upcoming' | 'past' | 'closed'
const TAB_QUERY: Record<Tab, Record<string, string>> = {
  upcoming: { when: 'upcoming', status: 'pending,confirmed', order: 'asc' },
  past: { when: 'past', status: 'pending,confirmed', order: 'desc' },
  closed: { status: 'cancelled,rejected,expired', order: 'desc' },
}

export default function MyBookings() {
  const { me } = useAuth()
  const [tab, setTab] = useState<Tab>('upcoming')
  const [page, setPage] = useState(1)
  const [target, setTarget] = useState<Booking | null>(null)
  const qc = useQueryClient()
  const toast = useToast()
  const q = useQuery({ queryKey: ['bookings', 'mine', tab, page], queryFn: () => api.get<Paged<Booking>>('/bookings', { scope: 'mine', ...TAB_QUERY[tab], page, pageSize: 10 }) })
  const cancel = useMutation({
    mutationFn: (v: { id: string; scope: 'single' | 'series' }) => api.post<{ bookings: Booking[] }>(`/bookings/${v.id}/cancel`, { scope: v.scope }),
    onSuccess: (r) => { toast(r.bookings.length > 1 ? `${r.bookings.length} bookings cancelled` : 'Booking cancelled'); setTarget(null); void qc.invalidateQueries({ queryKey: ['bookings'] }); void qc.invalidateQueries({ queryKey: ['availability'] }); void qc.invalidateQueries({ queryKey: ['usage'] }) },
  })

  return (
    <>
      <PageHeader title="My bookings" subtitle="Everything you’ve booked or been invited to, including history." />
      <Tabs value={tab} onChange={(t) => { setTab(t); setPage(1) }} tabs={[{ id: 'upcoming', label: 'Upcoming' }, { id: 'past', label: 'Past' }, { id: 'closed', label: 'Cancelled & declined' }]} />
      {q.isLoading ? <Loading /> : q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !q.data?.items.length ? (
        <EmptyState title="No bookings here" hint={tab === 'upcoming' ? 'Book a room or equipment from the calendar.' : 'Nothing to show for this view.'} />
      ) : (
        <Card>
          <ul className="divide-y divide-zinc-100">
            {q.data.items.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-sm font-medium"><span className="truncate">{b.title}</span><Badge tone={statusTone(b.status)}>{b.status}</Badge>{b.seriesId && <Badge>Recurring</Badge>}</p>
                  <p className="mt-0.5 text-xs text-zinc-500">{b.resourceName} · {b.officeName} · {fmtRange(b.startsAt, b.endsAt, b.timezone)}</p>
                  {b.status === 'pending' && <p className="mt-0.5 text-xs text-amber-700">Awaiting Site Manager approval · {untilExpiry(b.expiresAt)}</p>}
                  {b.lastDecision?.reason && <p className="mt-0.5 text-xs text-zinc-500">{b.lastDecision.decidedByName ?? 'System'}: {b.lastDecision.reason}</p>}
                  {b.participants.length > 0 && <p className="mt-0.5 text-xs text-zinc-500">With {b.participants.map((p) => p.name).join(', ')}</p>}
                </div>
                {tab === 'upcoming' && (b.status === 'pending' || b.status === 'confirmed') && b.user.id === me!.id && (
                  <Button size="sm" onClick={() => setTarget(b)}>Cancel</Button>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
      {q.data && <Pagination page={page} pageSize={q.data.pageSize} total={q.data.total} onPage={setPage} />}
      <Modal open={!!target} onClose={() => setTarget(null)} title="Cancel booking"
        footer={<><Button onClick={() => setTarget(null)}>Keep it</Button>
          {target?.seriesId && <Button variant="danger" loading={cancel.isPending} onClick={() => cancel.mutate({ id: target.id, scope: 'series' })}>Cancel all remaining in series</Button>}
          <Button variant="danger" loading={cancel.isPending} onClick={() => target && cancel.mutate({ id: target.id, scope: 'single' })}>{target?.seriesId ? 'Cancel this one' : 'Cancel booking'}</Button></>}>
        <InlineError error={cancel.error} />
        {target && <p className="text-sm">Cancel <strong>{target.title}</strong> ({target.resourceName}, {fmtRange(target.startsAt, target.endsAt, target.timezone)})? The slot becomes available to others.</p>}
      </Modal>
    </>
  )
}
