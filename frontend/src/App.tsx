import type { ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth/AuthContext'
import { OfficeProvider } from './auth/OfficeContext'
import Layout from './components/Layout'
import { Loading } from './components/ui'
import type { Role } from './lib/types'
import Approvals from './pages/Approvals'
import AuditLogs from './pages/AuditLogs'
import BookingCalendar from './pages/BookingCalendar'
import Dashboard from './pages/Dashboard'
import { Login, Signup } from './pages/Auth'
import MyBookings from './pages/MyBookings'
import Offices from './pages/Offices'
import Resources from './pages/Resources'
import Settings from './pages/Settings'
import Users from './pages/Users'

/** UI-level gate only. The API enforces every permission again on the server; this just hides pages that would 403. */
function Guard({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { me } = useAuth()
  if (roles && me && !roles.includes(me.role)) return <Navigate to="/" replace />
  return <>{children}</>
}

export default function App() {
  const { me, loading } = useAuth()
  if (loading) return <div className="min-h-full bg-zinc-50"><Loading label="Restoring your session…" /></div>
  if (!me) {
    return (
      <Routes>
        <Route path="/signup" element={<Signup />} />
        <Route path="*" element={<Login />} />
      </Routes>
    )
  }
  return (
    <OfficeProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="offices" element={<Offices />} />
          <Route path="rooms" element={<BookingCalendar type="room" />} />
          <Route path="equipment" element={<BookingCalendar type="equipment" />} />
          <Route path="bookings" element={<Guard roles={['member', 'team_lead', 'site_manager', 'admin']}><MyBookings /></Guard>} />
          <Route path="approvals" element={<Guard roles={['site_manager', 'admin', 'auditor']}><Approvals /></Guard>} />
          <Route path="users" element={<Guard roles={['admin', 'auditor']}><Users /></Guard>} />
          <Route path="resources" element={<Guard roles={['admin', 'site_manager', 'auditor']}><Resources /></Guard>} />
          <Route path="audit" element={<Guard roles={['admin', 'auditor']}><AuditLogs /></Guard>} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </OfficeProvider>
  )
}
