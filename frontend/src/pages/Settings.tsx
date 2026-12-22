import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/AuthContext'
import { Badge, Button, Card, Field, InlineError, PageHeader, inputCls, useToast } from '../components/ui'
import { api, errorDetails, setAccessToken, type SessionResponse } from '../lib/api'
import { ROLE_LABEL } from '../lib/types'

export default function Settings() {
  const { me, reloadMe, logout } = useAuth()
  const toast = useToast()
  const [name, setName] = useState(me!.name)
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' })
  const profile = useMutation({ mutationFn: () => api.patch('/me', { name }), onSuccess: async () => { await reloadMe(); toast('Profile updated') } })
  const password = useMutation({
    mutationFn: () => api.post<SessionResponse>('/me/password', pw),
    onSuccess: (s) => { setAccessToken(s.accessToken); setPw({ currentPassword: '', newPassword: '' }); toast('Password changed. Other devices were signed out.') },
  })
  return (
    <>
      <PageHeader title="Settings" subtitle="Your profile and security." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4 p-5">
          <h2 className="text-sm font-semibold">Profile</h2>
          <InlineError error={profile.error} details={errorDetails(profile.error)} />
          <Field label="Name"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Email"><input className={inputCls} value={me!.email} disabled /></Field>
          <p className="text-sm text-zinc-600">Role: <Badge tone="indigo">{ROLE_LABEL[me!.role]}</Badge> <span className="text-xs text-zinc-500">— managed by your admin</span></p>
          <Button variant="primary" loading={profile.isPending} disabled={!name.trim() || name.trim() === me!.name} onClick={() => profile.mutate()}>Save profile</Button>
        </Card>
        <Card className="space-y-4 p-5">
          <h2 className="text-sm font-semibold">Change password</h2>
          <InlineError error={password.error} details={errorDetails(password.error)} />
          <Field label="Current password"><input className={inputCls} type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} /></Field>
          <Field label="New password" hint="At least 10 characters, with letters and numbers."><input className={inputCls} type="password" autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} /></Field>
          <Button variant="primary" loading={password.isPending} disabled={!pw.currentPassword || pw.newPassword.length < 10} onClick={() => password.mutate()}>Change password</Button>
        </Card>
        <Card className="p-5"><h2 className="text-sm font-semibold">Session</h2><p className="mt-1 text-sm text-zinc-500">Signing out ends this session on this device.</p><Button className="mt-3" onClick={() => void logout()}>Sign out</Button></Card>
        {me!.role === 'admin' && <CompanyJoinCodeCard />}
      </div>
    </>
  )
}

function CompanyJoinCodeCard() {
  const qc = useQueryClient()
  const toast = useToast()
  const q = useQuery({ queryKey: ['company', 'join-code'], queryFn: () => api.get<{ joinCode: string | null }>('/company/join-code') })
  const regen = useMutation({
    mutationFn: () => api.post<{ joinCode: string | null }>('/company/join-code/regenerate'),
    onSuccess: () => { toast('Join code regenerated'); void qc.invalidateQueries({ queryKey: ['company', 'join-code'] }) },
  })
  const disable = useMutation({
    mutationFn: () => api.del<{ joinCode: string | null }>('/company/join-code'),
    onSuccess: () => { toast('Join code disabled'); void qc.invalidateQueries({ queryKey: ['company', 'join-code'] }) },
  })

  const code = q.data?.joinCode
  return (
    <Card className="space-y-4 p-5">
      <div>
        <h2 className="text-sm font-semibold">Company</h2>
        <p className="mt-1 text-xs text-zinc-500">Share this join code with colleagues so they can sign up and join your company.</p>
      </div>
      {q.isLoading ? (
        <p className="text-sm text-zinc-500">Loading…</p>
      ) : code ? (
        <div className="flex items-center gap-2">
          <code className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-1.5 font-mono text-sm font-semibold tracking-wider text-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100">
            {code}
          </code>
          <Button size="sm" onClick={() => { void navigator.clipboard?.writeText(code); toast('Copied join code') }}>Copy</Button>
        </div>
      ) : (
        <p className="text-sm text-amber-700">Join code is currently disabled. Regenerate one to allow self-service signups.</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="primary" loading={regen.isPending} onClick={() => regen.mutate()}>
          {code ? 'Regenerate code' : 'Enable & generate code'}
        </Button>
        {code && (
          <Button size="sm" variant="danger" loading={disable.isPending} onClick={() => disable.mutate()}>
            Disable code
          </Button>
        )}
      </div>
    </Card>
  )
}
