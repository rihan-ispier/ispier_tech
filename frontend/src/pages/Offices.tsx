import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useOffice } from '../auth/OfficeContext'
import { Badge, Button, Card, EmptyState, ErrorState, Loading, PageHeader } from '../components/ui'
import { nowIn, zoneAbbr } from '../lib/time'
import { useAuth } from '../auth/AuthContext'

export default function Offices() {
  const { offices, office, setOfficeId, loading, error } = useOffice()
  const { me } = useAuth()
  const nav = useNavigate()
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 30_000); return () => clearInterval(t) }, [])

  if (loading) return <Loading />
  if (error) return <ErrorState error={error} />
  return (
    <>
      <PageHeader title="Offices" subtitle="Choose where you’re booking. Times throughout the app are shown in the selected office’s local time." />
      {offices.length === 0 ? (
        <EmptyState title="No offices yet" hint={me?.role === 'admin' ? 'Add your first office under Resources.' : 'Ask an admin to add an office.'}
          action={me?.role === 'admin' ? <Button variant="primary" onClick={() => nav('/resources')}>Go to Resources</Button> : undefined} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {offices.map((o) => (
            <Card key={o.id} className={o.id === office?.id ? 'ring-2 ring-brand-500' : ''}>
              <div className="p-5">
                <div className="flex items-start justify-between"><h2 className="font-medium">{o.name}</h2>{o.id === office?.id && <Badge tone="indigo">Selected</Badge>}</div>
                <p className="mt-0.5 text-sm text-zinc-500">{o.city}</p>
                <dl className="mt-4 space-y-1 text-sm">
                  <div className="flex justify-between"><dt className="text-zinc-500">Timezone</dt><dd>{o.timezone} ({zoneAbbr(o.timezone)})</dd></div>
                  <div className="flex justify-between"><dt className="text-zinc-500">Local time now</dt><dd className="tabular-nums">{nowIn(o.timezone)}</dd></div>
                </dl>
                <div className="mt-4 flex gap-2">
                  <Button variant="primary" size="sm" onClick={() => { setOfficeId(o.id); nav('/rooms') }}>Book a room</Button>
                  <Button size="sm" onClick={() => { setOfficeId(o.id); nav('/equipment') }}>Equipment</Button>
                  {o.id !== office?.id && <Button size="sm" variant="ghost" onClick={() => setOfficeId(o.id)}>Select</Button>}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  )
}
