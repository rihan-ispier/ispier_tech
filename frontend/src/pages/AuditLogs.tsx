import { Fragment, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Card, EmptyState, ErrorState, Loading, PageHeader, Pagination, inputCls } from '../components/ui'
import { api } from '../lib/api'
import type { AuditItem, Paged } from '../lib/types'

const ACTIONS = ['auth.login', 'auth.login_failed', 'auth.refresh_reuse_detected', 'booking.created', 'booking.requested', 'booking.cancelled', 'booking.approved', 'booking.rejected', 'booking.expired', 'user.created', 'user.role_changed', 'user.deactivated', 'user.activated', 'user.password_reset', 'office.created', 'office.updated', 'room.created', 'equipment.created']

export default function AuditLogs() {
  const [action, setAction] = useState('')
  const [page, setPage] = useState(1)
  const [openId, setOpenId] = useState<string | null>(null)
  const q = useQuery({ queryKey: ['audit', action, page], queryFn: () => api.get<Paged<AuditItem>>('/audit-logs', { action, page, pageSize: 25 }) })
  return (
    <>
      <PageHeader title="Audit logs" subtitle="Append-only record of security-relevant and booking activity. Entries cannot be edited or deleted." />
      <div className="mb-4"><select aria-label="Filter by action" className={`${inputCls} w-auto`} value={action} onChange={(e) => { setAction(e.target.value); setPage(1) }}><option value="">All actions</option>{ACTIONS.map((a) => <option key={a}>{a}</option>)}</select></div>
      {q.isLoading ? <Loading /> : q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !q.data?.items.length ? <EmptyState title="No matching events" /> : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500"><tr><th className="px-4 py-2.5">When</th><th className="px-4 py-2.5">Action</th><th className="px-4 py-2.5">Actor</th><th className="px-4 py-2.5">IP</th><th /></tr></thead>
            <tbody className="divide-y divide-zinc-100">
              {q.data.items.map((a) => (
                <Fragment key={a.id}>
                  <tr>
                    <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-zinc-600">{new Date(a.createdAt).toLocaleString()}</td>
                    <td className="px-4 py-2.5 font-mono text-xs">{a.action}</td>
                    <td className="px-4 py-2.5">{a.actor ? (a.actor.name ?? a.actor.email) : <span className="text-zinc-400">system</span>}</td>
                    <td className="px-4 py-2.5 text-xs text-zinc-500">{a.ip ?? '—'}</td>
                    <td className="px-4 py-2.5 text-right"><button className="text-xs font-medium text-brand-700 hover:underline" onClick={() => setOpenId(openId === a.id ? null : a.id)}>{openId === a.id ? 'Hide' : 'Details'}</button></td>
                  </tr>
                  {openId === a.id && <tr><td colSpan={5} className="bg-zinc-50 px-4 py-3"><pre className="overflow-x-auto text-xs">{JSON.stringify({ entityType: a.entityType, entityId: a.entityId, ...a.metadata }, null, 2)}</pre></td></tr>}
                </Fragment>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      {q.data && <Pagination page={page} pageSize={q.data.pageSize} total={q.data.total} onPage={setPage} />}
    </>
  )
}
