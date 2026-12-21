const BASE: string = import.meta.env.VITE_API_URL ?? '/api/v1'

export class ApiError extends Error {
  status: number
  code: string
  details?: unknown
  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

// The access token lives only in memory (never localStorage) so XSS cannot exfiltrate a persistent credential.
// Persistence across reloads comes from the httpOnly refresh cookie.
let accessToken: string | null = null
let onSessionLost: (() => void) | null = null
export const setAccessToken = (t: string | null) => { accessToken = t }
export const setSessionLostHandler = (fn: () => void) => { onSessionLost = fn }

export interface SessionResponse { accessToken: string; expiresInSeconds: number; user: { id: string; companyId: string; email: string; name: string; role: string } }

let refreshing: Promise<SessionResponse | null> | null = null
export function refreshSession(): Promise<SessionResponse | null> {
  // single-flight: parallel 401s share one refresh (refresh tokens are single-use)
  refreshing ??= fetch(`${BASE}/auth/refresh`, { method: 'POST', credentials: 'include' })
    .then(async (r) => {
      if (!r.ok) return null
      const s = (await r.json()) as SessionResponse
      accessToken = s.accessToken
      return s
    })
    .catch(() => null)
    .finally(() => { refreshing = null })
  return refreshing
}

type Query = Record<string, string | number | boolean | undefined | null>
interface Opts { body?: unknown; query?: Query; auth?: boolean }

async function raw(method: string, path: string, opts: Opts): Promise<Response> {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(opts.query ?? {})) if (v !== undefined && v !== null && v !== '') qs.set(k, String(v))
  const url = `${BASE}${path}${qs.size ? `?${qs}` : ''}`
  const headers: Record<string, string> = {}
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json'
  if (opts.auth !== false && accessToken) headers.Authorization = `Bearer ${accessToken}`
  return fetch(url, { method, headers, credentials: 'include', body: opts.body === undefined ? undefined : JSON.stringify(opts.body) })
}

export async function request<T>(method: string, path: string, opts: Opts = {}): Promise<T> {
  let res = await raw(method, path, opts)
  if (res.status === 401 && opts.auth !== false) {
    const s = await refreshSession()
    if (s) res = await raw(method, path, opts)
    else { accessToken = null; onSessionLost?.() }
  }
  if (res.status === 204) return undefined as T
  const text = await res.text()
  const json = text ? JSON.parse(text) : null
  if (!res.ok) {
    const e = json?.error
    throw new ApiError(res.status, e?.code ?? 'error', e?.message ?? `Request failed (${res.status})`, e?.details)
  }
  return json as T
}

export const api = {
  get: <T>(p: string, query?: Query) => request<T>('GET', p, { query }),
  post: <T>(p: string, body?: unknown, auth = true) => request<T>('POST', p, { body: body ?? {}, auth }),
  patch: <T>(p: string, body: unknown) => request<T>('PATCH', p, { body }),
  put: <T>(p: string, body: unknown) => request<T>('PUT', p, { body }),
  del: <T>(p: string) => request<T>('DELETE', p),
}

/** Human-readable text for any thrown error, including per-field/occurrence details. */
export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) return e.message
  return e instanceof Error ? e.message : 'Something went wrong'
}
export function errorDetails(e: unknown): string[] {
  if (!(e instanceof ApiError) || !Array.isArray(e.details)) return []
  return (e.details as { message?: string; path?: string; date?: string }[])
    .map((d) => [d.path || d.date, d.message].filter(Boolean).join(': '))
    .filter(Boolean)
}
