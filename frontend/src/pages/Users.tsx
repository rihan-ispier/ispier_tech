import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/AuthContext'
import { Badge, Button, Card, EmptyState, ErrorState, Field, InlineError, Loading, Modal, PageHeader, Pagination, inputCls, useToast } from '../components/ui'
import { api, errorDetails } from '../lib/api'
import { ROLES, ROLE_LABEL, type AppUser, type Paged, type Role } from '../lib/types'

export default function Users() {
  const { me } = useAuth()
  const isAdmin = me!.role === 'admin'
  const [search, setSearch] = useState('')
  const [role, setRole] = useState('')
  const [page, setPage] = useState(1)
  const [creating, setCreating] = useState(false)
  const [resetFor, setResetFor] = useState<AppUser | null>(null)
  const qc = useQueryClient()
  const toast = useToast()
  const q = useQuery({ queryKey: ['users', search, role, page], queryFn: () => api.get<Paged<AppUser>>('/users', { q: search, role, page, pageSize: 20 }) })
  const patch = useMutation({
    mutationFn: (v: { id: string; body: Partial<{ role: Role; isActive: boolean }> }) => api.patch<AppUser>(`/users/${v.id}`, v.body),
    onSuccess: () => { toast('User updated — changes apply immediately'); void qc.invalidateQueries({ queryKey: ['users'] }) },
    onError: (e) => toast(e instanceof Error ? e.message : 'Update failed', 'err'),
  })
  const decideRole = useMutation({
    mutationFn: (v: { id: string; decision: 'approve' | 'decline' }) => api.post<AppUser>(`/users/${v.id}/role-request`, { decision: v.decision }),
    onSuccess: (_, v) => { toast(v.decision === 'approve' ? 'Role request approved' : 'Role request declined'); void qc.invalidateQueries({ queryKey: ['users'] }) },
    onError: (e) => toast(e instanceof Error ? e.message : 'Action failed', 'err'),
  })
  const pendingRequests = (q.data?.items ?? []).filter((u) => u.requestedRole)

  return (
    <>
      <PageHeader title="Users" subtitle={isAdmin ? 'Role changes take effect on the user’s very next request — no sign-out needed.' : 'Read-only view of everyone in your company.'}
        actions={isAdmin ? <Button variant="primary" onClick={() => setCreating(true)}>Add user</Button> : undefined} />
      {isAdmin && pendingRequests.length > 0 && (
        <Card className="mb-4 divide-y divide-zinc-100 border-amber-200 bg-amber-50/40 dark:border-amber-800 dark:bg-amber-950/20">
          <div className="px-4 py-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-300">Pending role requests</h2>
          </div>
          {pendingRequests.map((u) => (
            <div key={u.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
              <div>
                <p className="font-medium text-zinc-900 dark:text-zinc-100">{u.name} <span className="text-xs text-zinc-500">{u.email}</span></p>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">Requested <Badge tone="amber">{ROLE_LABEL[u.requestedRole!]}</Badge> (currently {ROLE_LABEL[u.role]})</p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="primary" loading={decideRole.isPending} onClick={() => decideRole.mutate({ id: u.id, decision: 'approve' })}>Approve</Button>
                <Button size="sm" variant="ghost" loading={decideRole.isPending} onClick={() => decideRole.mutate({ id: u.id, decision: 'decline' })}>Decline</Button>
              </div>
            </div>
          ))}
        </Card>
      )}
      <div className="mb-4 flex flex-wrap gap-2">
        <input aria-label="Search users" className={`${inputCls} max-w-xs`} placeholder="Search name or email" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} />
        <select aria-label="Filter by role" className={`${inputCls} w-auto`} value={role} onChange={(e) => { setRole(e.target.value); setPage(1) }}>
          <option value="">All roles</option>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
        </select>
      </div>
      {q.isLoading ? <Loading /> : q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !q.data?.items.length ? <EmptyState title="No users match" /> : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500"><tr><th className="px-4 py-2.5">Name</th><th className="px-4 py-2.5">Role</th><th className="px-4 py-2.5">Status</th>{isAdmin && <th className="px-4 py-2.5 text-right">Actions</th>}</tr></thead>
            <tbody className="divide-y divide-zinc-100">
              {q.data.items.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3"><p className="font-medium">{u.name}{u.id === me!.id && <span className="ml-1 text-xs text-zinc-400">(you)</span>}</p><p className="text-xs text-zinc-500">{u.email}</p></td>
                  <td className="px-4 py-3">{isAdmin ? (
                    <select aria-label={`Role for ${u.name}`} className={`${inputCls} w-auto py-1`} value={u.role} onChange={(e) => patch.mutate({ id: u.id, body: { role: e.target.value as Role } })}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select>
                  ) : <Badge tone="indigo">{ROLE_LABEL[u.role]}</Badge>}</td>
                  <td className="px-4 py-3"><Badge tone={u.isActive ? 'green' : 'gray'}>{u.isActive ? 'Active' : 'Deactivated'}</Badge></td>
                  {isAdmin && <td className="px-4 py-3 text-right"><div className="flex justify-end gap-2"><Button size="sm" onClick={() => setResetFor(u)}>Reset password</Button><Button size="sm" onClick={() => patch.mutate({ id: u.id, body: { isActive: !u.isActive } })}>{u.isActive ? 'Deactivate' : 'Reactivate'}</Button></div></td>}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      {q.data && <Pagination page={page} pageSize={q.data.pageSize} total={q.data.total} onPage={setPage} />}
      {creating && <CreateUser onClose={() => setCreating(false)} />}
      {resetFor && <ResetPassword user={resetFor} onClose={() => setResetFor(null)} />}
    </>
  )
}

function CreateUser({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient(); const toast = useToast()
  const [f, setF] = useState({ name: '', email: '', password: '', role: 'member' as Role })
  const m = useMutation({ mutationFn: () => api.post('/users', f), onSuccess: () => { toast('User created'); void qc.invalidateQueries({ queryKey: ['users'] }); void qc.invalidateQueries({ queryKey: ['directory'] }); onClose() } })
  const submit = (e: FormEvent) => { e.preventDefault(); m.mutate() }
  return (
    <Modal open onClose={onClose} title="Add user" footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" type="submit" form="create-user" loading={m.isPending}>Create user</Button></>}>
      <form id="create-user" onSubmit={submit} className="space-y-4">
        <InlineError error={m.error} details={errorDetails(m.error)} />
        <Field label="Full name"><input className={inputCls} required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Email"><input className={inputCls} type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Temporary password" hint="Share it securely; they can change it in Settings."><input className={inputCls} type="password" autoComplete="new-password" minLength={10} required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        <Field label="Role"><select className={inputCls} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></Field>
      </form>
    </Modal>
  )
}

function ResetPassword({ user, onClose }: { user: AppUser; onClose: () => void }) {
  const toast = useToast()
  const [password, setPassword] = useState('')
  const m = useMutation({ mutationFn: () => api.post(`/users/${user.id}/password`, { password }), onSuccess: () => { toast(`Password reset for ${user.name}; their sessions were signed out`); onClose() } })
  return (
    <Modal open onClose={onClose} title={`Reset password — ${user.name}`} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={m.isPending} disabled={password.length < 10} onClick={() => m.mutate()}>Reset password</Button></>}>
      <InlineError error={m.error} details={errorDetails(m.error)} />
      <Field label="New password" hint="At least 10 characters with letters and numbers. All of this user’s sessions will be signed out."><input className={inputCls} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
    </Modal>
  )
}
