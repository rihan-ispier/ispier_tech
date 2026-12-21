import { useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { Button, Field, InlineError, inputCls } from '../components/ui'
import { errorDetails } from '../lib/api'

function Shell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="flex min-h-full items-center justify-center bg-gradient-to-b from-white to-zinc-100 px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center gap-2"><span className="grid size-8 place-items-center rounded-lg bg-brand-600 font-bold text-white">S</span><span className="font-semibold tracking-tight">Spaces</span></div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-zinc-500">{subtitle}</p>
        <div className="mt-6 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">{children}</div>
        <p className="mt-4 text-center text-sm text-zinc-500">{footer}</p>
      </div>
    </div>
  )
}

export function Login() {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError(null)
    try { await login(email, password) } catch (err) { setError(err); setBusy(false) }
  }
  return (
    <Shell title="Sign in" subtitle="Book rooms and equipment across your offices." footer={<>New company? <Link className="font-medium text-brand-700 hover:underline" to="/signup">Create a workspace</Link></>}>
      <form onSubmit={submit} className="space-y-4">
        <InlineError error={error} />
        <Field label="Work email"><input className={inputCls} type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Password"><input className={inputCls} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <Button variant="primary" type="submit" loading={busy} className="w-full">Sign in</Button>
      </form>
    </Shell>
  )
}

export function Signup() {
  const { register } = useAuth()
  const [f, setF] = useState({ companyName: '', name: '', email: '', password: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }))
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError(null)
    try { await register(f) } catch (err) { setError(err); setBusy(false) }
  }
  return (
    <Shell title="Create your workspace" subtitle="You’ll be the first admin. Invite colleagues afterwards." footer={<>Already have an account? <Link className="font-medium text-brand-700 hover:underline" to="/">Sign in</Link></>}>
      <form onSubmit={submit} className="space-y-4">
        <InlineError error={error} details={errorDetails(error)} />
        <Field label="Company name"><input className={inputCls} required value={f.companyName} onChange={set('companyName')} /></Field>
        <Field label="Your name"><input className={inputCls} autoComplete="name" required value={f.name} onChange={set('name')} /></Field>
        <Field label="Work email"><input className={inputCls} type="email" autoComplete="username" required value={f.email} onChange={set('email')} /></Field>
        <Field label="Password" hint="At least 10 characters, with letters and numbers."><input className={inputCls} type="password" autoComplete="new-password" minLength={10} required value={f.password} onChange={set('password')} /></Field>
        <Button variant="primary" type="submit" loading={busy} className="w-full">Create workspace</Button>
      </form>
    </Shell>
  )
}
