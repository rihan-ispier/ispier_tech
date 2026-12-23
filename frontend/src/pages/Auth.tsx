import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Eye, EyeOff } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { Button, Field, InlineError, cx, inputCls, useToast } from '../components/ui'
import { errorDetails } from '../lib/api'
import { BRAND_NAME, BRAND_TAGLINE } from '../lib/brand'

const YEAR = new Date().getFullYear()

function Shell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-full lg:grid-cols-2">
      <div className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-brand-900 via-brand-700 to-zinc-900 p-6 text-white lg:order-2 lg:p-12">
        <svg
          aria-hidden
          viewBox="0 0 800 600"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25"
          preserveAspectRatio="xMidYMid slice"
        >
          <defs>
            <linearGradient id="glass" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#c7d2fe" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#312e81" stopOpacity="0.1" />
            </linearGradient>
          </defs>
          <rect x="60" y="140" width="110" height="460" rx="4" fill="url(#glass)" />
          <rect x="190" y="80" width="140" height="520" rx="4" fill="url(#glass)" />
          <rect x="350" y="190" width="120" height="410" rx="4" fill="url(#glass)" />
          <rect x="490" y="110" width="150" height="490" rx="4" fill="url(#glass)" />
          <rect x="660" y="220" width="90" height="380" rx="4" fill="url(#glass)" />
        </svg>
        <div className="relative z-10 flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-white/15 text-base font-bold text-white ring-1 ring-white/25 backdrop-blur">
            I
          </span>
          <span className="text-lg font-semibold tracking-tight">{BRAND_NAME}</span>
        </div>
        <div className="relative z-10 mt-8 lg:mt-0">
          <p className="text-xs font-medium uppercase tracking-widest text-brand-200">{BRAND_TAGLINE}</p>
          <h2 className="mt-2 max-w-md text-2xl font-semibold tracking-tight lg:text-3xl">
            Book rooms, manage equipment, and coordinate offices in one place.
          </h2>
          <p className="mt-3 max-w-md text-sm text-brand-100/80">
            Timezone-aware scheduling, automated 15-minute cleanup buffers, and role-based approvals across every site.
          </p>
        </div>
        <p className="relative z-10 hidden text-xs text-brand-200/70 lg:block">
          © {YEAR} {BRAND_NAME}
        </p>
      </div>

      <div className="flex items-center justify-center bg-zinc-50 px-4 py-10 dark:bg-zinc-950 lg:order-1 lg:px-12">
        <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-8">
          <div className="mb-6">
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">{title}</h1>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{subtitle}</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  )
}

function PasswordInput({
  value, onChange, autoComplete, minLength, placeholder,
}: {
  value: string
  onChange: (v: string) => void
  autoComplete: string
  minLength?: number
  placeholder?: string
}) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <input
        className={`${inputCls} pr-10`}
        type={show ? 'text' : 'password'}
        required
        minLength={minLength}
        autoComplete={autoComplete}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <button
        type="button"
        aria-label={show ? 'Hide password' : 'Show password'}
        onClick={() => setShow((s) => !s)}
        className="absolute inset-y-0 right-0 flex items-center px-3 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300"
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  )
}

export function Login() {
  const { me, login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)
  const [waking, setWaking] = useState(false)
  if (me) return <Navigate to="/" replace />

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    setBusy(true)
    setWaking(false)
    const timer = setTimeout(() => setWaking(true), 4000)
    try {
      await login(email, password)
    } catch (ex) {
      setErr(ex)
    } finally {
      clearTimeout(timer)
      setWaking(false)
      setBusy(false)
    }
  }

  return (
    <Shell title={`Sign in to ${BRAND_NAME}`} subtitle="Enter your work email and password to continue.">
      <form className="space-y-4" onSubmit={submit}>
        <InlineError error={err} />
        <Field label="Work email">
          <input className={inputCls} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password">
          <PasswordInput value={password} onChange={setPassword} autoComplete="current-password" />
        </Field>
        <Button variant="primary" type="submit" loading={busy} className="w-full">Sign in</Button>
        {waking && <p className="text-center text-xs text-zinc-500">Waking up the server, this can take up to a minute...</p>}
        <p className="text-center text-sm text-zinc-600 dark:text-zinc-400">
          Setting up a new company? <Link className="font-medium text-brand-700 hover:underline dark:text-brand-400" to="/signup">Create a workspace</Link>
        </p>
      </form>
    </Shell>
  )
}

type JoinRole = 'member' | 'team_lead' | 'site_manager' | 'auditor'

const JOIN_ROLES: Array<{ value: JoinRole; label: string; desc: string }> = [
  { value: 'member', label: 'Member', desc: 'Book rooms and equipment within weekly office allowance.' },
  { value: 'team_lead', label: 'Team Lead', desc: 'Book resources without the Member weekly hour cap.' },
  { value: 'site_manager', label: 'Site Manager', desc: 'Manage assigned offices and approve restricted equipment (requires Admin approval).' },
  { value: 'auditor', label: 'Auditor', desc: 'Read-only access to bookings, resources, and audit logs (requires Admin approval).' },
]

export function Signup() {
  const { me, register, join } = useAuth()
  const toast = useToast()
  const [tab, setTab] = useState<'join' | 'create'>('join')
  const [f, setF] = useState({ companyName: '', name: '', email: '', password: '', joinCode: '', role: 'member' as JoinRole })
  const [err, setErr] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)
  if (me) return <Navigate to="/" replace />
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((s) => ({ ...s, [k]: e.target.value }))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    setBusy(true)
    try {
      if (tab === 'create') {
        await register({ companyName: f.companyName, name: f.name, email: f.email, password: f.password })
      } else {
        await join({ name: f.name, email: f.email, password: f.password, joinCode: f.joinCode, role: f.role })
        if (f.role === 'site_manager' || f.role === 'auditor') {
          const label = JOIN_ROLES.find((r) => r.value === f.role)?.label ?? f.role
          toast(`Your ${label} access is awaiting admin approval. You have Member access in the meantime.`)
        }
      }
    } catch (ex) {
      setErr(ex)
    } finally {
      setBusy(false)
    }
  }

  const selectedRole = JOIN_ROLES.find((r) => r.value === f.role)!

  return (
    <Shell
      title={tab === 'join' ? `Join a company on ${BRAND_NAME}` : `Create your ${BRAND_NAME} workspace`}
      subtitle={tab === 'join' ? 'Enter your company join code and choose your role.' : 'You will start as the company Admin.'}
    >
      <div className="mb-5 grid grid-cols-2 rounded-lg border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-700 dark:bg-zinc-800" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'join'}
          onClick={() => { setTab('join'); setErr(null) }}
          className={cx('rounded-md py-1.5 text-xs font-medium transition', tab === 'join' ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-900 dark:text-zinc-100' : 'text-zinc-600 dark:text-zinc-400')}
        >
          Join a company
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'create'}
          onClick={() => { setTab('create'); setErr(null) }}
          className={cx('rounded-md py-1.5 text-xs font-medium transition', tab === 'create' ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-900 dark:text-zinc-100' : 'text-zinc-600 dark:text-zinc-400')}
        >
          Create a company
        </button>
      </div>

      <form className="space-y-4" onSubmit={submit}>
        <InlineError error={err} details={errorDetails(err)} />
        {tab === 'create' ? (
          <Field label="Company name"><input className={inputCls} required value={f.companyName} onChange={set('companyName')} /></Field>
        ) : (
          <Field label="Company join code" hint="Ask your company Admin for the 12-character join code.">
            <input className={`${inputCls} font-mono uppercase`} required value={f.joinCode} onChange={set('joinCode')} placeholder="e.g. A1B2C3D4E5F6" />
          </Field>
        )}
        <Field label="Your name"><input className={inputCls} required value={f.name} onChange={set('name')} /></Field>
        <Field label="Work email"><input className={inputCls} type="email" required autoComplete="email" value={f.email} onChange={set('email')} /></Field>
        <Field label="Password" hint="At least 10 characters with letters and numbers.">
          <PasswordInput value={f.password} onChange={(v) => setF((s) => ({ ...s, password: v }))} autoComplete="new-password" minLength={10} />
        </Field>
        {tab === 'join' && (
          <Field label="Role" hint={selectedRole.desc}>
            <select className={inputCls} value={f.role} onChange={set('role')}>
              {JOIN_ROLES.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          </Field>
        )}
        <Button variant="primary" type="submit" loading={busy} className="w-full">
          {tab === 'join' ? 'Join company' : 'Create workspace'}
        </Button>
        <p className="text-center text-sm text-zinc-600 dark:text-zinc-400">
          Already have an account? <Link className="font-medium text-brand-700 hover:underline dark:text-brand-400" to="/login">Sign in</Link>
        </p>
      </form>
    </Shell>
  )
}
