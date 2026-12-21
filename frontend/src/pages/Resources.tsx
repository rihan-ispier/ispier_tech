import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/AuthContext'
import { useOffice } from '../auth/OfficeContext'
import { Badge, Button, Card, EmptyState, ErrorState, Field, InlineError, Loading, Modal, PageHeader, Tabs, inputCls, useToast } from '../components/ui'
import { api, errorDetails } from '../lib/api'
import { fmtRange, zoneAbbr } from '../lib/time'
import type { AppUser, Availability, Booking, Equipment, Office, Paged, ResourceStatus, Room } from '../lib/types'

const ZONES = ['Asia/Kolkata', 'Europe/London', 'America/New_York']
const CURRENCIES = ['INR', 'GBP', 'USD', 'EUR']
const EQUIPMENT_TYPES = ['projector', 'laptop', 'microphone', 'speaker', 'camera', 'display', '3d_printer', 'cleanroom', 'general']
const RESTRICTED = ['3d_printer', 'cleanroom']

type Tab = 'offices' | 'rooms' | 'equipment'

const STATUS_LABEL: Record<ResourceStatus, string> = {
  available: 'Available',
  maintenance: 'Maintenance',
  inactive: 'Inactive',
}

function statusBadgeTone(status: ResourceStatus): 'green' | 'amber' | 'gray' {
  if (status === 'available') return 'green'
  if (status === 'maintenance') return 'amber'
  return 'gray'
}

export default function Resources() {
  const { me } = useAuth()
  const [tab, setTab] = useState<Tab>(me!.role === 'admin' ? 'offices' : 'rooms')
  const readOnly = me!.role === 'auditor'
  return (
    <>
      <PageHeader
        title="Resource management"
        subtitle={
          readOnly
            ? 'Read-only view of offices, rooms, and equipment.'
            : me!.role === 'site_manager'
              ? 'Manage rooms and equipment in the offices you are assigned to.'
              : 'Manage office locations, meeting rooms, and equipment inventory.'
        }
      />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'offices', label: 'Offices' },
          { id: 'rooms', label: 'Rooms' },
          { id: 'equipment', label: 'Equipment' },
        ]}
      />
      {tab === 'offices' && <OfficesTab />}
      {tab === 'rooms' && <RoomsTab />}
      {tab === 'equipment' && <EquipmentTab />}
    </>
  )
}

function useOfficeOptions() {
  const { me } = useAuth()
  const { offices } = useOffice()
  return me!.role === 'site_manager' ? offices.filter((o) => me!.managedOfficeIds.includes(o.id)) : offices
}

// ------------------------------------------------------------------ offices
function OfficesTab() {
  const { me } = useAuth()
  const isAdmin = me!.role === 'admin'
  const [edit, setEdit] = useState<Office | 'new' | null>(null)
  const [managers, setManagers] = useState<Office | null>(null)
  const q = useQuery({ queryKey: ['offices'], queryFn: () => api.get<{ items: Office[] }>('/offices') })
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  return (
    <>
      {isAdmin && (
        <div className="mb-4 flex justify-end">
          <Button variant="primary" onClick={() => setEdit('new')}>Add office</Button>
        </div>
      )}
      {!q.data?.items.length ? (
        <EmptyState title="No offices yet" hint="Add Bengaluru, London, New York — or any office with an IANA timezone." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {q.data.items.map((o) => (
            <Card key={o.id} className="flex flex-col justify-between p-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-zinc-900">{o.name}</p>
                  <Badge tone={o.isActive ? 'green' : 'gray'}>{o.isActive ? 'Active' : 'Inactive'}</Badge>
                </div>
                <p className="mt-1 text-xs text-zinc-500">
                  {o.city}{o.country ? `, ${o.country}` : ''}
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  {o.timezone} ({zoneAbbr(o.timezone)}){o.currency ? ` · ${o.currency}` : ''}
                </p>
                <p className="mt-2 text-xs text-zinc-500">
                  {o.managerIds.length} site manager{o.managerIds.length === 1 ? '' : 's'}
                </p>
              </div>
              {isAdmin && (
                <div className="mt-4 flex gap-2 border-t border-zinc-100 pt-3">
                  <Button size="sm" onClick={() => setManagers(o)}>Site managers</Button>
                  <Button size="sm" onClick={() => setEdit(o)}>Edit</Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
      {edit && <OfficeModal office={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
      {managers && <ManagersModal office={managers} onClose={() => setManagers(null)} />}
    </>
  )
}

function OfficeModal({ office, onClose }: { office: Office | null; onClose: () => void }) {
  const qc = useQueryClient(); const toast = useToast()
  const [f, setF] = useState({
    name: office?.name ?? '',
    city: office?.city ?? '',
    country: office?.country ?? '',
    timezone: office?.timezone ?? ZONES[0]!,
    currency: office?.currency ?? 'INR',
    isActive: office?.isActive ?? true,
  })
  const m = useMutation({
    mutationFn: () =>
      office
        ? api.patch(`/offices/${office.id}`, {
            name: f.name,
            city: f.city,
            country: f.country || null,
            timezone: f.timezone,
            currency: f.currency || null,
            isActive: f.isActive,
          })
        : api.post('/offices', {
            name: f.name,
            city: f.city,
            country: f.country || undefined,
            timezone: f.timezone,
            currency: f.currency || undefined,
          }),
    onSuccess: () => {
      toast(office ? 'Office updated' : 'Office created')
      void qc.invalidateQueries({ queryKey: ['offices'] })
      onClose()
    },
  })
  return (
    <Modal
      open
      onClose={onClose}
      title={office ? 'Edit office' : 'Add office'}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={m.isPending} disabled={!f.name.trim() || !f.city.trim()} onClick={() => m.mutate()}>
            Save
          </Button>
        </>
      }
    >
      <InlineError error={m.error} details={errorDetails(m.error)} />
      <Field label="Name"><input className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="City"><input className={inputCls} value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} /></Field>
        <Field label="Country"><input className={inputCls} value={f.country} onChange={(e) => setF({ ...f, country: e.target.value })} /></Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Timezone (IANA)">
          <input list="zones" className={inputCls} value={f.timezone} onChange={(e) => setF({ ...f, timezone: e.target.value })} />
          <datalist id="zones">{ZONES.map((z) => <option key={z} value={z} />)}</datalist>
        </Field>
        <Field label="Currency">
          <input list="currencies" className={inputCls} value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value.toUpperCase() })} />
          <datalist id="currencies">{CURRENCIES.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
      </div>
      {office && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={f.isActive} onChange={(e) => setF({ ...f, isActive: e.target.checked })} />
          Active (accepting bookings)
        </label>
      )}
    </Modal>
  )
}

function ManagersModal({ office, onClose }: { office: Office; onClose: () => void }) {
  const qc = useQueryClient(); const toast = useToast()
  const [ids, setIds] = useState<string[]>(office.managerIds)
  const users = useQuery({ queryKey: ['users', 'site-managers'], queryFn: () => api.get<Paged<AppUser>>('/users', { role: 'site_manager', isActive: true, pageSize: 100 }) })
  const m = useMutation({
    mutationFn: () => api.put(`/offices/${office.id}/managers`, { userIds: ids }),
    onSuccess: () => { toast('Site managers updated'); void qc.invalidateQueries({ queryKey: ['offices'] }); onClose() },
  })
  return (
    <Modal
      open
      onClose={onClose}
      title={`Site managers — ${office.name}`}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={m.isPending} onClick={() => m.mutate()}>Save</Button>
        </>
      }
    >
      <InlineError error={m.error} />
      <p className="text-sm text-zinc-600">Assigned site managers can approve restricted-equipment requests and manage resources for this office. Admins always can.</p>
      {users.isLoading ? (
        <Loading />
      ) : !users.data?.items.length ? (
        <p className="text-sm text-zinc-500">No active users with the Site Manager role yet. Create one under Users.</p>
      ) : (
        <ul>
          {users.data.items.map((u) => (
            <li key={u.id}>
              <label className="flex items-center gap-2 py-1 text-sm">
                <input
                  type="checkbox"
                  checked={ids.includes(u.id)}
                  onChange={(e) => setIds((s) => (e.target.checked ? [...s, u.id] : s.filter((x) => x !== u.id)))}
                />
                {u.name} <span className="text-xs text-zinc-500">{u.email}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}

// -------------------------------------------------------------------- rooms
function RoomsTab() {
  const { me } = useAuth(); const { office, offices } = useOffice()
  const options = useOfficeOptions()
  const [officeId, setOfficeId] = useState(office?.id ?? offices[0]?.id ?? '')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | ResourceStatus>('all')
  const [sortBy, setSortBy] = useState<'name' | 'capacity'>('name')
  const [edit, setEdit] = useState<Room | 'new' | null>(null)
  const [view, setView] = useState<Room | null>(null)
  const qc = useQueryClient(); const toast = useToast()
  const canEdit = me!.role !== 'auditor' && options.some((o) => o.id === officeId)
  const q = useQuery({
    queryKey: ['rooms', officeId, 'all'],
    enabled: !!officeId,
    queryFn: () => api.get<{ items: Room[] }>('/rooms', { officeId, includeInactive: true }),
  })
  const del = useMutation({
    mutationFn: (id: string) => api.del(`/rooms/${id}`),
    onSuccess: () => { toast('Room deleted'); void qc.invalidateQueries({ queryKey: ['rooms'] }) },
    onError: (e) => toast(e instanceof Error ? e.message : 'Failed', 'err'),
  })

  const filtered = useMemo(() => {
    const items = q.data?.items ?? []
    return items
      .filter((r) => {
        const st: ResourceStatus = r.status ?? (r.isActive ? 'available' : 'inactive')
        if (statusFilter !== 'all' && st !== statusFilter) return false
        if (search.trim() && !r.name.toLowerCase().includes(search.trim().toLowerCase())) return false
        return true
      })
      .sort((a, b) => (sortBy === 'capacity' ? b.capacity - a.capacity : a.name.localeCompare(b.name)))
  }, [q.data?.items, search, statusFilter, sortBy])

  const currentOffice = offices.find((o) => o.id === officeId)

  return (
    <>
      <ResourceToolbar
        officeId={officeId}
        onOfficeChange={setOfficeId}
        offices={offices}
        search={search}
        onSearch={setSearch}
        statusFilter={statusFilter}
        onStatusFilter={setStatusFilter}
        sortBy={sortBy}
        onSortBy={(v) => setSortBy(v as 'name' | 'capacity')}
        sortOptions={[{ value: 'name', label: 'Sort: Name' }, { value: 'capacity', label: 'Sort: Capacity' }]}
        action={canEdit ? <Button variant="primary" onClick={() => setEdit('new')}>Add room</Button> : undefined}
      />
      {q.isLoading ? (
        <Loading />
      ) : q.error ? (
        <ErrorState error={q.error} />
      ) : !filtered.length ? (
        <EmptyState title="No rooms match your filters" />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((r) => {
            const st: ResourceStatus = r.status ?? (r.isActive ? 'available' : 'inactive')
            return (
              <Card key={r.id} className="flex flex-col justify-between p-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-zinc-900">{r.name}</p>
                    <Badge tone={statusBadgeTone(st)}>{STATUS_LABEL[st]}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-zinc-500">
                    {currentOffice?.name ?? 'Office'} · {r.capacity} seats
                  </p>
                  {r.description && <p className="mt-1.5 text-xs text-zinc-600">{r.description}</p>}
                </div>
                <div className="mt-4 flex flex-wrap gap-2 border-t border-zinc-100 pt-3">
                  <Button size="sm" onClick={() => setView(r)}>View</Button>
                  {canEdit && (
                    <>
                      <Button size="sm" onClick={() => setEdit(r)}>Edit</Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => confirm(`Delete ${r.name}? This only works if it has never been booked.`) && del.mutate(r.id)}
                      >
                        Delete
                      </Button>
                    </>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}
      {edit && <RoomModal officeId={officeId} room={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
      {view && currentOffice && (
        <ResourceDetailModal
          office={currentOffice}
          resourceType="room"
          resourceId={view.id}
          title={view.name}
          subtitle={`${view.capacity} seats · ${STATUS_LABEL[view.status ?? (view.isActive ? 'available' : 'inactive')]}`}
          description={view.description}
          onClose={() => setView(null)}
        />
      )}
    </>
  )
}

function RoomModal({ officeId, room, onClose }: { officeId: string; room: Room | null; onClose: () => void }) {
  const qc = useQueryClient(); const toast = useToast()
  const [f, setF] = useState({
    name: room?.name ?? '',
    capacity: room?.capacity ?? 8,
    description: room?.description ?? '',
    status: (room?.status ?? (room?.isActive === false ? 'inactive' : 'available')) as ResourceStatus,
  })
  const m = useMutation({
    mutationFn: () =>
      room
        ? api.patch(`/rooms/${room.id}`, { name: f.name, capacity: f.capacity, description: f.description || null, status: f.status })
        : api.post('/rooms', { officeId, name: f.name, capacity: f.capacity, description: f.description || undefined, status: f.status }),
    onSuccess: () => {
      toast('Room saved')
      void qc.invalidateQueries({ queryKey: ['rooms'] })
      void qc.invalidateQueries({ queryKey: ['availability'] })
      onClose()
    },
  })
  return (
    <Modal
      open
      onClose={onClose}
      title={room ? 'Edit room' : 'Add room'}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={m.isPending} disabled={!f.name.trim() || f.capacity < 1} onClick={() => m.mutate()}>
            Save
          </Button>
        </>
      }
    >
      <InlineError error={m.error} details={errorDetails(m.error)} />
      <Field label="Name"><input className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Capacity (seats)"><input className={inputCls} type="number" min={1} value={f.capacity} onChange={(e) => setF({ ...f, capacity: Number(e.target.value) })} /></Field>
        <Field label="Status">
          <select className={inputCls} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as ResourceStatus })}>
            <option value="available">Available</option>
            <option value="maintenance">Maintenance</option>
            <option value="inactive">Inactive</option>
          </select>
        </Field>
      </div>
      <Field label="Description"><input className={inputCls} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
    </Modal>
  )
}

// ---------------------------------------------------------------- equipment
function EquipmentTab() {
  const { me } = useAuth(); const { office, offices } = useOffice()
  const options = useOfficeOptions()
  const [officeId, setOfficeId] = useState(office?.id ?? offices[0]?.id ?? '')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | ResourceStatus>('all')
  const [onlyRestricted, setOnlyRestricted] = useState(false)
  const [sortBy, setSortBy] = useState<'name' | 'quantity'>('name')
  const [edit, setEdit] = useState<Equipment | 'new' | null>(null)
  const [view, setView] = useState<Equipment | null>(null)
  const qc = useQueryClient(); const toast = useToast()
  const canEdit = me!.role !== 'auditor' && options.some((o) => o.id === officeId)
  const q = useQuery({
    queryKey: ['equipment', officeId, 'all'],
    enabled: !!officeId,
    queryFn: () => api.get<{ items: Equipment[] }>('/equipment', { officeId, includeInactive: true }),
  })
  const del = useMutation({
    mutationFn: (id: string) => api.del(`/equipment/${id}`),
    onSuccess: () => { toast('Equipment deleted'); void qc.invalidateQueries({ queryKey: ['equipment'] }) },
    onError: (e) => toast(e instanceof Error ? e.message : 'Failed', 'err'),
  })

  const filtered = useMemo(() => {
    const items = q.data?.items ?? []
    return items
      .filter((r) => {
        const st: ResourceStatus = r.status ?? (r.isActive ? 'available' : 'inactive')
        if (statusFilter !== 'all' && st !== statusFilter) return false
        if (onlyRestricted && !r.requiresApproval) return false
        if (search.trim() && !r.name.toLowerCase().includes(search.trim().toLowerCase())) return false
        return true
      })
      .sort((a, b) => (sortBy === 'quantity' ? (b.totalQuantity ?? 1) - (a.totalQuantity ?? 1) : a.name.localeCompare(b.name)))
  }, [q.data?.items, search, statusFilter, onlyRestricted, sortBy])

  const currentOffice = offices.find((o) => o.id === officeId)

  return (
    <>
      <ResourceToolbar
        officeId={officeId}
        onOfficeChange={setOfficeId}
        offices={offices}
        search={search}
        onSearch={setSearch}
        statusFilter={statusFilter}
        onStatusFilter={setStatusFilter}
        sortBy={sortBy}
        onSortBy={(v) => setSortBy(v as 'name' | 'quantity')}
        sortOptions={[{ value: 'name', label: 'Sort: Name' }, { value: 'quantity', label: 'Sort: Quantity' }]}
        extraFilter={
          <label className="flex items-center gap-1.5 text-xs text-zinc-600">
            <input type="checkbox" checked={onlyRestricted} onChange={(e) => setOnlyRestricted(e.target.checked)} />
            Restricted only
          </label>
        }
        action={canEdit ? <Button variant="primary" onClick={() => setEdit('new')}>Add equipment</Button> : undefined}
      />
      {q.isLoading ? (
        <Loading />
      ) : q.error ? (
        <ErrorState error={q.error} />
      ) : !filtered.length ? (
        <EmptyState title="No equipment matches your filters" />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((r) => {
            const st: ResourceStatus = r.status ?? (r.isActive ? 'available' : 'inactive')
            return (
              <Card key={r.id} className="flex flex-col justify-between p-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-zinc-900">{r.name}</p>
                    <Badge tone={statusBadgeTone(st)}>{STATUS_LABEL[st]}</Badge>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-zinc-500">
                    <span>{r.type.replaceAll('_', ' ')}</span>
                    <span>·</span>
                    <span>{r.totalQuantity ?? 1} unit{(r.totalQuantity ?? 1) === 1 ? '' : 's'}</span>
                    {r.requiresApproval && <Badge tone="amber">Restricted</Badge>}
                  </div>
                  {r.description && <p className="mt-1.5 text-xs text-zinc-600">{r.description}</p>}
                </div>
                <div className="mt-4 flex flex-wrap gap-2 border-t border-zinc-100 pt-3">
                  <Button size="sm" onClick={() => setView(r)}>View</Button>
                  {canEdit && (
                    <>
                      <Button size="sm" onClick={() => setEdit(r)}>Edit</Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => confirm(`Delete ${r.name}? This only works if it has never been booked.`) && del.mutate(r.id)}
                      >
                        Delete
                      </Button>
                    </>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}
      {edit && <EquipmentModal officeId={officeId} item={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
      {view && currentOffice && (
        <ResourceDetailModal
          office={currentOffice}
          resourceType="equipment"
          resourceId={view.id}
          title={view.name}
          subtitle={`${view.type.replaceAll('_', ' ')} · ${view.totalQuantity ?? 1} units · ${STATUS_LABEL[view.status ?? (view.isActive ? 'available' : 'inactive')]}${view.requiresApproval ? ' · Restricted' : ''}`}
          description={view.description}
          onClose={() => setView(null)}
        />
      )}
    </>
  )
}

function EquipmentModal({ officeId, item, onClose }: { officeId: string; item: Equipment | null; onClose: () => void }) {
  const qc = useQueryClient(); const toast = useToast()
  const [f, setF] = useState({
    name: item?.name ?? '',
    type: item?.type ?? 'general',
    totalQuantity: item?.totalQuantity ?? 1,
    requiresApproval: item?.requiresApproval ?? false,
    description: item?.description ?? '',
    status: (item?.status ?? (item?.isActive === false ? 'inactive' : 'available')) as ResourceStatus,
  })
  const restricted = RESTRICTED.includes(f.type)
  const m = useMutation({
    mutationFn: () =>
      item
        ? api.patch(`/equipment/${item.id}`, {
            name: f.name,
            type: f.type,
            totalQuantity: f.totalQuantity,
            requiresApproval: restricted ? true : f.requiresApproval,
            description: f.description || null,
            status: f.status,
          })
        : api.post('/equipment', {
            officeId,
            name: f.name,
            type: f.type,
            totalQuantity: f.totalQuantity,
            requiresApproval: restricted ? true : f.requiresApproval,
            description: f.description || undefined,
            status: f.status,
          }),
    onSuccess: () => {
      toast('Equipment saved')
      void qc.invalidateQueries({ queryKey: ['equipment'] })
      void qc.invalidateQueries({ queryKey: ['availability'] })
      onClose()
    },
  })
  return (
    <Modal
      open
      onClose={onClose}
      title={item ? 'Edit equipment' : 'Add equipment'}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={m.isPending} disabled={!f.name.trim() || f.totalQuantity < 1} onClick={() => m.mutate()}>
            Save
          </Button>
        </>
      }
    >
      <InlineError error={m.error} details={errorDetails(m.error)} />
      <Field label="Name"><input className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Type">
          <input list="eqtypes" className={inputCls} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_') })} />
          <datalist id="eqtypes">{EQUIPMENT_TYPES.map((t) => <option key={t} value={t} />)}</datalist>
        </Field>
        <Field label="Quantity">
          <input className={inputCls} type="number" min={1} value={f.totalQuantity} onChange={(e) => setF({ ...f, totalQuantity: Number(e.target.value) })} />
        </Field>
        <Field label="Status">
          <select className={inputCls} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as ResourceStatus })}>
            <option value="available">Available</option>
            <option value="maintenance">Maintenance</option>
            <option value="inactive">Inactive</option>
          </select>
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" disabled={restricted} checked={restricted || f.requiresApproval} onChange={(e) => setF({ ...f, requiresApproval: e.target.checked })} />
        Requires Site Manager approval{restricted && ' (mandatory for this type)'}
      </label>
      <Field label="Description"><input className={inputCls} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
    </Modal>
  )
}

// ------------------------------------------------------------ shared toolbar & detail modal
function ResourceToolbar({
  officeId, onOfficeChange, offices, search, onSearch, statusFilter, onStatusFilter, sortBy, onSortBy, sortOptions, extraFilter, action,
}: {
  officeId: string
  onOfficeChange: (v: string) => void
  offices: Office[]
  search: string
  onSearch: (v: string) => void
  statusFilter: 'all' | ResourceStatus
  onStatusFilter: (v: 'all' | ResourceStatus) => void
  sortBy: string
  onSortBy: (v: string) => void
  sortOptions: Array<{ value: string; label: string }>
  extraFilter?: React.ReactNode
  action?: React.ReactNode
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Office" className={`${inputCls} w-auto`} value={officeId} onChange={(e) => onOfficeChange(e.target.value)}>
          {offices.map((o) => (
            <option key={o.id} value={o.id}>{o.name} ({o.city})</option>
          ))}
        </select>
        <input
          aria-label="Search resources"
          placeholder="Search by name..."
          className={`${inputCls} w-48`}
          value={search}
          onChange={(e) => onSearch(e.target.value)}
        />
        <select aria-label="Status filter" className={`${inputCls} w-auto`} value={statusFilter} onChange={(e) => onStatusFilter(e.target.value as 'all' | ResourceStatus)}>
          <option value="all">All statuses</option>
          <option value="available">Available</option>
          <option value="maintenance">Maintenance</option>
          <option value="inactive">Inactive</option>
        </select>
        <select aria-label="Sort" className={`${inputCls} w-auto`} value={sortBy} onChange={(e) => onSortBy(e.target.value)}>
          {sortOptions.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        {extraFilter}
      </div>
      {action}
    </div>
  )
}

function ResourceDetailModal({
  office, resourceType, resourceId, title, subtitle, description, onClose,
}: {
  office: Office
  resourceType: 'room' | 'equipment'
  resourceId: string
  title: string
  subtitle: string
  description: string | null
  onClose: () => void
}) {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10))
  const avail = useQuery({
    queryKey: ['availability', office.id, resourceType, date],
    queryFn: () => api.get<Availability>('/availability', { officeId: office.id, type: resourceType, date }),
  })
  const history = useQuery({
    queryKey: ['bookings', 'resource', resourceType, resourceId],
    queryFn: () => api.get<Paged<Booking>>('/bookings', { officeId: office.id, resourceType, pageSize: 20 }),
  })
  const busy = avail.data?.resources.find((r) => r.id === resourceId)?.busy ?? []
  const bookings = (history.data?.items ?? []).filter((b) => b.resourceId === resourceId)

  return (
    <Modal open onClose={onClose} title={title} footer={<Button onClick={onClose}>Close</Button>}>
      <p className="text-xs text-zinc-500">{office.name} · {subtitle}</p>
      {description && <p className="mt-2 text-sm text-zinc-700">{description}</p>}

      <div className="mt-4 border-t border-zinc-100 pt-3">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Availability ({office.timezone})</p>
          <input type="date" className={`${inputCls} w-auto text-xs`} value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        {avail.isLoading ? (
          <Loading />
        ) : !busy.length ? (
          <p className="text-xs text-emerald-700">No bookings on {date} — fully available.</p>
        ) : (
          <ul className="space-y-1 text-xs">
            {busy.map((b, i) => (
              <li key={b.id ?? i} className="flex items-center justify-between rounded bg-zinc-50 px-2 py-1">
                <span>{fmtRange(b.startsAt, b.endsAt, office.timezone)}</span>
                <Badge tone={b.status === 'confirmed' ? 'green' : 'amber'}>{b.status}</Badge>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-4 border-t border-zinc-100 pt-3">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Recent booking history</p>
        {history.isLoading ? (
          <Loading />
        ) : !bookings.length ? (
          <p className="text-xs text-zinc-500">No bookings recorded for this resource yet.</p>
        ) : (
          <ul className="max-h-48 space-y-1.5 overflow-y-auto text-xs">
            {bookings.map((b) => (
              <li key={b.id} className="flex items-center justify-between rounded border border-zinc-100 px-2.5 py-1.5">
                <div>
                  <p className="font-medium text-zinc-800">{b.title}</p>
                  <p className="text-zinc-500">{fmtRange(b.startsAt, b.endsAt, office.timezone)} · {b.user.name}</p>
                </div>
                <Badge tone={b.status === 'confirmed' ? 'green' : b.status === 'pending' ? 'amber' : 'gray'}>{b.status}</Badge>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  )
}
