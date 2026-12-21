import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/AuthContext'
import { Badge, Button, Card, EmptyState, ErrorState, Field, InlineError, Loading, Modal, PageHeader, Pagination, Tabs, inputCls, statusTone, useToast } from '../components/ui'
import { api } from '../lib/api'
import { fmtRange, untilExpiry } from '../lib/time'
import type { Booking, Paged } from '../lib/types'

type Tab = 'pending' | 'confirmed' | 'rejected' | 'expired'

export default function Approvals() {
  const { me } = useAuth()
  const canDecide = me!.role === 'admin' || me!.role === 'site_manager'
  const [tab, setTab] = useState<Tab>('pending')
  const [page, setPage] = useState(1)
  const [target, setTarget] = useState<{ b: Booking; decision: 'approved' | 'rejected' } | null>(null)
  const [reason, setReason] = useState('')
  const [series, setSeries] = useState(false)
  const qc = useQueryClient()
  const toast = useToast()

  const q = useQuery({ queryKey: ['approvals', tab, page], queryFn: () => api.get<Paged<Booking>>('/approvals', { status: tab, page, pageSize: 10 }), refetchInterval: tab === 'pending' ? 30_000 : false })
  const decide = useMutation({
    mutationFn: () => api.post<{ bookings: Booking[] }>(`/approvals/${target!.b.id}/decision`, { decision: target!.decision, reason: reason || undefined, applyToSeries: series || undefined }),
    onSuccess: (r) => { toast(`${r.bookings.length} request${r.bookings.length > 1 ? 's' : ''} ${target!.decision}`); close(); void qc.invalidateQueries({ queryKey: ['approvals'] }); void qc.invalidateQueries({ queryKey: ['availability'] }) },
    onError: () => void qc.invalidateQueries({ queryKey: ['approvals'] }),
  })
  function open(b: Booking, decision: 'approved' | 'rejected') { setTarget({ b, decision }); setReason(''); setSeries(false); decide.reset() }
  function close() { setTarget(null) }

  return (
    <>
      <PageHeader title="Approvals" subtitle={canDecide ? 'Requests for restricted equipment (3D printers, cleanrooms). Pending requests hold their slot and expire 24 hours after submission.' : 'Read-only view of approval requests.'} />
      <Tabs value={tab} onChange={(t) => { setTab(t); setPage(1) }} tabs={[{ id: 'pending', label: 'Pending' }, { id: 'confirmed', label: 'Approved' }, { id: 'rejected', label: 'Rejected' }, { id: 'expired', label: 'Expired' }]} />
      {q.isLoading ? <Loading /> : q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !q.data?.items.length ? (
        <EmptyState title={tab === 'pending' ? 'No requests waiting' : 'Nothing here'} hint={tab === 'pending' ? 'New requests for restricted equipment will show up here.' : undefined} />
      ) : (
        <div className="space-y-3">
          {q.data.items.map((b) => {
            const mine = b.user.id === me!.id
            return (
              <Card key={b.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-2 text-sm font-medium">{b.resourceName}<Badge tone={statusTone(b.status)}>{b.status}</Badge>{b.seriesId && <Badge>Recurring</Badge>}</p>
                    <p className="mt-1 text-sm">{b.title} — requested by <strong>{b.user.name}</strong></p>
                    <p className="text-xs text-zinc-500">{b.officeName} · {fmtRange(b.startsAt, b.endsAt, b.timezone)}</p>
                    {b.status === 'pending' && <p className="mt-1 text-xs text-amber-700">Auto-expires: {untilExpiry(b.expiresAt)}</p>}
                    {b.lastDecision && <p className="mt-1 text-xs text-zinc-500">{b.lastDecision.decision} by {b.lastDecision.decidedByName ?? 'system'}{b.lastDecision.reason ? ` — ${b.lastDecision.reason}` : ''}</p>}
                  </div>
                  {canDecide && b.status === 'pending' && (
                    mine ? <p className="max-w-52 text-xs text-zinc-500">You can’t decide your own request. Another approver must.</p> : (
                      <div className="flex gap-2"><Button size="sm" variant="primary" onClick={() => open(b, 'approved')}>Approve</Button><Button size="sm" onClick={() => open(b, 'rejected')}>Reject</Button></div>
                    )
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}
      {q.data && <Pagination page={page} pageSize={q.data.pageSize} total={q.data.total} onPage={setPage} />}
      <Modal open={!!target} onClose={close} title={target?.decision === 'approved' ? 'Approve request' : 'Reject request'}
        footer={<><Button onClick={close}>Back</Button><Button variant={target?.decision === 'approved' ? 'primary' : 'danger'} loading={decide.isPending} disabled={target?.decision === 'rejected' && reason.trim().length < 3} onClick={() => decide.mutate()}>{target?.decision === 'approved' ? 'Approve' : 'Reject'}</Button></>}>
        <InlineError error={decide.error} />
        {target && <p className="text-sm"><strong>{target.b.resourceName}</strong> for {target.b.user.name}, {fmtRange(target.b.startsAt, target.b.endsAt, target.b.timezone)}.</p>}
        <Field label={target?.decision === 'rejected' ? 'Reason (required)' : 'Note (optional)'}><textarea className={inputCls} rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        {target?.b.seriesId && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={series} onChange={(e) => setSeries(e.target.checked)} />Apply to every pending request in this recurring series</label>}
      </Modal>
    </>
  )
}
