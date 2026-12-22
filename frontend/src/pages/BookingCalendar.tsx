import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { DateTime } from 'luxon'
import { useAuth } from '../auth/AuthContext'
import { useOffice } from '../auth/OfficeContext'
import { Badge, Button, Card, EmptyState, ErrorState, Field, InlineError, Loading, Modal, PageHeader, cx, inputCls, useToast } from '../components/ui'
import { api, errorDetails } from '../lib/api'
import { addDaysTo, hours, mondayOf, todayIn, zoneAbbr } from '../lib/time'
import type { Availability, AvailabilityResource, BusyBlock, Office, Usage } from '../lib/types'

const FIRST_HOUR = 8
const LAST_HOUR = 20
const HOUR_PX = 56
const TIMES = Array.from({ length: 96 }, (_, i) => `${String(Math.floor(i / 4)).padStart(2, '0')}:${String((i % 4) * 15).padStart(2, '0')}`)
const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
const fromMin = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

type ViewMode = 'day' | 'week' | 'month'
interface Slot { date: string; start: string; end: string }
interface SelectedBooking { block: BusyBlock; resource: AvailabilityResource }

export default function BookingCalendar({ type }: { type: 'room' | 'equipment' }) {
  const { me } = useAuth()
  const { office, loading: officeLoading } = useOffice()
  const toast = useToast()
  const [view, setView] = useState<ViewMode>('week')
  const [anchorDate, setAnchorDate] = useState<string | null>(null)
  const [resourceId, setResourceId] = useState<string>('all')
  const [slot, setSlot] = useState<Slot | null>(null)
  const [selectedBooking, setSelectedBooking] = useState<SelectedBooking | null>(null)
  const [dayPanelDate, setDayPanelDate] = useState<string | null>(null)
  const canBook = me!.role !== 'auditor'

  const zone = office?.timezone ?? 'UTC'
  const currentAnchor = anchorDate ?? todayIn(zone)
  const weekStart = mondayOf(currentAnchor, zone)
  const monthStart = DateTime.fromISO(currentAnchor, { zone }).startOf('month').toISODate()!
  const monthDays = DateTime.fromISO(currentAnchor, { zone }).daysInMonth ?? 30

  const queryFrom = view === 'day' ? currentAnchor : view === 'week' ? weekStart : monthStart
  const queryDays = view === 'day' ? 1 : view === 'week' ? 7 : monthDays

  const q = useQuery({
    queryKey: ['availability', office?.id, type, queryFrom, queryDays],
    enabled: !!office,
    queryFn: () => api.get<Availability>('/availability', { officeId: office!.id, from: queryFrom, days: queryDays, type }),
    refetchInterval: 30_000,
  })

  if (officeLoading) return <Loading />
  if (!office) return <EmptyState title="No office selected" hint="An admin needs to create an office before anything can be booked." />

  const resources = q.data?.resources ?? []
  const isAll = resourceId === 'all'
  const selected = isAll ? resources[0] : (resources.find((r) => r.id === resourceId) ?? resources[0])
  const visibleResources = isAll ? resources : (selected ? [selected] : [])
  const label = type === 'room' ? 'Rooms' : 'Equipment'

  const stepDate = (dir: -1 | 1) => {
    const dt = DateTime.fromISO(currentAnchor, { zone })
    if (view === 'day') setAnchorDate(dt.plus({ days: dir }).toISODate()!)
    else if (view === 'week') setAnchorDate(dt.plus({ weeks: dir }).toISODate()!)
    else setAnchorDate(dt.plus({ months: dir }).toISODate()!)
  }

  const rangeLabel = (() => {
    const dt = DateTime.fromISO(currentAnchor, { zone })
    if (view === 'day') return dt.toFormat('cccc, d LLLL yyyy')
    if (view === 'week') {
      const ws = DateTime.fromISO(weekStart, { zone })
      const we = ws.plus({ days: 6 })
      return `${ws.toFormat('d LLL')} – ${we.toFormat('d LLL yyyy')}`
    }
    return dt.toFormat('LLLL yyyy')
  })()

  return (
    <>
      <PageHeader
        title={type === 'room' ? 'Room availability' : 'Equipment booking'}
        subtitle={
          type === 'room'
            ? 'View available meeting rooms, check existing reservations and book your preferred time.'
            : `${office.name} · times in ${office.timezone} (${zoneAbbr(office.timezone)}). Every booking is followed by a 15-minute cleanup gap.`
        }
        actions={
          canBook && selected ? (
            <Button variant="primary" onClick={() => setSlot(defaultSlot(zone, currentAnchor))}>+ New booking</Button>
          ) : undefined
        }
      />

      {q.isLoading ? (
        <Loading />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : resources.length === 0 ? (
        <EmptyState title={`No ${label.toLowerCase()} in this office`} hint="A site manager or admin can add some under Resources." />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label={label}>
            <button
              role="tab"
              aria-selected={isAll}
              onClick={() => setResourceId('all')}
              className={cx(
                'rounded-full border px-3.5 py-1.5 text-sm transition',
                isAll
                  ? 'border-brand-600 bg-brand-50 font-medium text-brand-700 shadow-sm dark:bg-brand-900/40 dark:text-brand-200'
                  : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300',
              )}
            >
              All {label.toLowerCase()}
            </button>
            {resources.map((r) => (
              <button
                key={r.id}
                role="tab"
                aria-selected={!isAll && r.id === selected?.id}
                onClick={() => setResourceId(r.id)}
                className={cx(
                  'rounded-full border px-3.5 py-1.5 text-sm transition',
                  !isAll && r.id === selected?.id
                    ? 'border-brand-600 bg-brand-50 font-medium text-brand-700 shadow-sm dark:bg-brand-900/40 dark:text-brand-200'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300',
                )}
              >
                {r.name}
                {r.requiresApproval && <span title="Requires Site Manager approval" className="ml-1.5 text-amber-500">●</span>}
              </button>
            ))}
          </div>

          {!isAll && selected && <ResourceInfo r={selected} office={office} type={type} />}

          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" aria-label="Previous" onClick={() => stepDate(-1)}>←</Button>
              <Button size="sm" onClick={() => setAnchorDate(null)}>Today</Button>
              <Button size="sm" aria-label="Next" onClick={() => stepDate(1)}>→</Button>
              <input
                type="date"
                aria-label="Jump to date"
                className={`${inputCls} w-auto py-1 text-xs`}
                value={currentAnchor}
                onChange={(e) => e.target.value && setAnchorDate(e.target.value)}
              />
              <span className="ml-1 text-sm font-semibold text-zinc-900">{rangeLabel}</span>
            </div>

            <div className="inline-flex rounded-lg border border-zinc-200 bg-white p-0.5 shadow-sm">
              {(['day', 'week', 'month'] as ViewMode[]).map((m) => (
                <button
                  key={m}
                  onClick={() => setView(m)}
                  className={cx(
                    'rounded-md px-3 py-1 text-xs font-medium capitalize transition',
                    view === m ? 'bg-brand-600 text-white' : 'text-zinc-600 hover:bg-zinc-100',
                  )}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {selected && view !== 'month' && (
            <TimeGrid
              resource={selected}
              zone={zone}
              days={Array.from({ length: view === 'day' ? 1 : 7 }, (_, i) =>
                DateTime.fromISO(view === 'day' ? currentAnchor : addDaysTo(weekStart, i), { zone }),
              )}
              canBook={canBook}
              onPick={(s) => (canBook ? setSlot(s) : toast('Auditors have read-only access', 'err'))}
              onSelectBooking={(block) => setSelectedBooking({ block, resource: selected })}
            />
          )}

          {selected && view === 'month' && (
            <MonthGrid
              resources={visibleResources}
              showResourceName={isAll}
              zone={zone}
              anchorDate={currentAnchor}
              canBook={canBook}
              onOpenDay={(isoDate) => setDayPanelDate(isoDate)}
              onNewBooking={(isoDate) => (canBook ? setSlot({ date: isoDate, start: '09:00', end: '10:00' }) : toast('Auditors have read-only access', 'err'))}
              onSelectBooking={(block, res) => setSelectedBooking({ block, resource: res })}
            />
          )}

          <Legend />
        </>
      )}

      {slot && selected && (
        <BookingModal office={office} type={type} resource={selected} initial={slot} onClose={() => setSlot(null)} />
      )}

      {selectedBooking && (
        <BookingDrawer
          office={office}
          resource={selectedBooking.resource}
          block={selectedBooking.block}
          onClose={() => setSelectedBooking(null)}
        />
      )}

      {dayPanelDate && (
        <DayPanelModal
          date={dayPanelDate}
          zone={zone}
          resources={visibleResources}
          canBook={canBook}
          onNewBooking={() => {
            const d = dayPanelDate
            setDayPanelDate(null)
            setSlot({ date: d, start: '09:00', end: '10:00' })
          }}
          onSelectBooking={(block, res) => {
            setDayPanelDate(null)
            setSelectedBooking({ block, resource: res })
          }}
          onClose={() => setDayPanelDate(null)}
        />
      )}
    </>
  )
}

function defaultSlot(zone: string, anchorDate?: string): Slot {
  const n = DateTime.now().setZone(zone).plus({ minutes: 30 })
  const start = Math.max(FIRST_HOUR * 60, Math.min(Math.ceil((n.hour * 60 + n.minute) / 15) * 15, (LAST_HOUR - 1) * 60))
  return {
    date: anchorDate ?? n.toISODate()!,
    start: fromMin(start),
    end: fromMin(Math.min(start + 60, LAST_HOUR * 60)),
  }
}

function ResourceInfo({ r, office, type }: { r: AvailabilityResource; office: Office; type: string }) {
  return (
    <Card className="mb-4 flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div className="flex flex-wrap items-center gap-2 text-sm text-zinc-600">
        <span className="font-semibold text-zinc-900">{r.name}</span>
        <span>·</span>
        <span>{office.name}</span>
        {type === 'room' ? (
          <Badge tone="indigo">Seats {r.capacity}</Badge>
        ) : (
          <>
            <Badge>{(r.type ?? '').replaceAll('_', ' ')}</Badge>
            {r.requiresApproval && <Badge tone="amber">Requires Site Manager approval</Badge>}
          </>
        )}
        <Badge tone="green">Available</Badge>
      </div>
      <span className="text-xs text-zinc-500">
        Timezone: {office.timezone} ({zoneAbbr(office.timezone)}) · 15m cleanup after each booking
      </span>
    </Card>
  )
}

function Legend() {
  return (
    <ul className="mt-3 flex flex-wrap gap-4 text-xs text-zinc-600">
      <li className="flex items-center gap-1.5"><span className="size-3 rounded bg-brand-600" />Your booking (Confirmed)</li>
      <li className="flex items-center gap-1.5"><span className="size-3 rounded bg-indigo-400" />Booked by colleague</li>
      <li className="flex items-center gap-1.5"><span className="hatch size-3 rounded border border-amber-500 bg-amber-200" />Pending approval (slot held)</li>
      <li className="flex items-center gap-1.5"><span className="hatch size-3 rounded bg-zinc-200" />15-min cleanup gap</li>
    </ul>
  )
}

function TimeGrid({
  resource, zone, days, canBook, onPick, onSelectBooking,
}: {
  resource: AvailabilityResource
  zone: string
  days: DateTime[]
  canBook: boolean
  onPick: (s: Slot) => void
  onSelectBooking: (b: BusyBlock) => void
}) {
  const hoursList = Array.from({ length: LAST_HOUR - FIRST_HOUR }, (_, i) => FIRST_HOUR + i)
  const nowLocal = DateTime.now().setZone(zone)
  const height = (LAST_HOUR - FIRST_HOUR) * HOUR_PX
  const colsClass = days.length === 1 ? 'grid-cols-[4rem_1fr]' : 'grid-cols-[4rem_repeat(7,1fr)]'

  const blocks = useMemo(
    () =>
      days.map((d) => {
        const ds = d.startOf('day')
        const de = ds.plus({ days: 1 })
        const mins = (x: string) => DateTime.fromISO(x, { zone }).diff(ds, 'minutes').minutes
        return resource.busy
          .filter((b) => DateTime.fromISO(b.holdEndsAt) > ds && DateTime.fromISO(b.startsAt) < de)
          .map((b) => ({
            b,
            s: Math.max(mins(b.startsAt), FIRST_HOUR * 60),
            e: Math.min(mins(b.endsAt), LAST_HOUR * 60),
            h: Math.min(mins(b.holdEndsAt), LAST_HOUR * 60),
          }))
      }),
    [resource, days, zone],
  )

  const px = (m: number) => ((m - FIRST_HOUR * 60) / 60) * HOUR_PX
  const nowMins = nowLocal.hour * 60 + nowLocal.minute
  const showNowLine = nowMins >= FIRST_HOUR * 60 && nowMins <= LAST_HOUR * 60

  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <div className={days.length === 1 ? 'min-w-[420px]' : 'min-w-[820px]'}>
          <div className={cx('grid border-b border-zinc-200 bg-zinc-50 text-center text-xs', colsClass)}>
            <div className="py-2 text-[11px] font-medium text-zinc-400">{zoneAbbr(zone)}</div>
            {days.map((d) => (
              <div
                key={d.toISODate()}
                className={cx('border-l border-zinc-200 px-1 py-2', d.hasSame(nowLocal, 'day') && 'bg-brand-50/60 font-semibold text-brand-700')}
              >
                <span className="block text-[11px] uppercase tracking-wide text-zinc-500">{d.toFormat('cccc')}</span>
                <span className="block text-sm text-zinc-900">{d.toFormat('d LLLL yyyy')}</span>
              </div>
            ))}
          </div>

          <div className={cx('relative grid', colsClass)} style={{ height }}>
            <div className="relative bg-white">
              {hoursList.map((h) => (
                <span
                  key={h}
                  className="absolute right-2 -translate-y-1/2 text-[11px] text-zinc-400"
                  style={{ top: (h - FIRST_HOUR) * HOUR_PX }}
                >
                  {h > FIRST_HOUR ? DateTime.fromObject({ hour: h }).toFormat('hh:mm a') : ''}
                </span>
              ))}
            </div>

            {days.map((d, di) => {
              const dateStr = d.toISODate()!
              return (
                <div
                  key={dateStr}
                  role="button"
                  tabIndex={0}
                  aria-label={`${d.toFormat('cccc d LLLL yyyy')}: click a time to book`}
                  className={cx('relative border-l border-zinc-200', canBook && 'cursor-pointer hover:bg-brand-50/30')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') onPick({ date: dateStr, start: '09:00', end: '10:00' })
                  }}
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect()
                    const mins = FIRST_HOUR * 60 + Math.floor(((e.clientY - rect.top) / HOUR_PX) * 2) * 30
                    const clamped = Math.max(FIRST_HOUR * 60, Math.min(mins, (LAST_HOUR - 1) * 60))
                    onPick({ date: dateStr, start: fromMin(clamped), end: fromMin(Math.min(clamped + 60, LAST_HOUR * 60)) })
                  }}
                >
                  {hoursList.map((h) => (
                    <div key={h} className="absolute inset-x-0 border-t border-zinc-100" style={{ top: (h - FIRST_HOUR) * HOUR_PX }} />
                  ))}
                  {showNowLine && d.hasSame(nowLocal, 'day') && (
                    <div className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-red-500" style={{ top: px(nowMins) }} />
                  )}
                  {blocks[di]!.map(({ b, s, e, h }) => {
                    const startFmt = DateTime.fromISO(b.startsAt, { zone }).toFormat('hh:mm a')
                    const endFmt = DateTime.fromISO(b.endsAt, { zone }).toFormat('hh:mm a')
                    return (
                      <div key={`${b.startsAt}-${b.id ?? 'x'}`} onClick={(ev) => { ev.stopPropagation(); onSelectBooking(b) }}>
                        {h > e && (
                          <div
                            className="hatch absolute inset-x-0.5 rounded-b bg-zinc-200/80"
                            style={{ top: px(e), height: px(h) - px(e) }}
                            title="15-minute cleanup gap (unavailable)"
                          />
                        )}
                        <div
                          title={`${b.title ?? 'Booked'} (${startFmt} – ${endFmt})`}
                          className={cx(
                            'absolute inset-x-0.5 cursor-pointer overflow-hidden rounded-md px-2 py-1 text-[11px] leading-tight shadow-sm transition hover:brightness-95',
                            b.status === 'pending'
                              ? 'hatch border border-amber-500 bg-amber-100 text-amber-950'
                              : b.mine
                                ? 'bg-brand-600 text-white'
                                : 'bg-indigo-400 text-white',
                          )}
                          style={{ top: px(s), height: Math.max(px(e) - px(s), 20) }}
                        >
                          <p className="truncate font-semibold">{b.mine ? (b.title ?? 'Your booking') : 'Reserved'}</p>
                          <p className="truncate opacity-90">{startFmt} – {endFmt}</p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </Card>
  )
}

function collectDayBookings(resources: AvailabilityResource[], d: DateTime, zone: string) {
  const ds = d.startOf('day')
  const de = ds.plus({ days: 1 })
  const out: Array<{ block: BusyBlock; resource: AvailabilityResource }> = []
  for (const res of resources) {
    for (const b of res.busy) {
      if (b.status === 'cancelled' || b.status === 'rejected' || b.status === 'expired') continue
      if (DateTime.fromISO(b.endsAt, { zone }) > ds && DateTime.fromISO(b.startsAt, { zone }) < de) {
        out.push({ block: b, resource: res })
      }
    }
  }
  out.sort((a, b) => a.block.startsAt.localeCompare(b.block.startsAt))
  return out
}

function MonthGrid({
  resources, showResourceName, zone, anchorDate, canBook, onOpenDay, onNewBooking, onSelectBooking,
}: {
  resources: AvailabilityResource[]
  showResourceName: boolean
  zone: string
  anchorDate: string
  canBook: boolean
  onOpenDay: (isoDate: string) => void
  onNewBooking: (isoDate: string) => void
  onSelectBooking: (block: BusyBlock, resource: AvailabilityResource) => void
}) {
  const first = DateTime.fromISO(anchorDate, { zone }).startOf('month')
  const startOffset = (first.weekday - 1 + 7) % 7
  const totalDays = first.daysInMonth ?? 30
  const cells = Array.from({ length: startOffset + totalDays }, (_, i) =>
    i < startOffset ? null : first.plus({ days: i - startOffset }),
  )
  const today = todayIn(zone)

  return (
    <Card className="overflow-hidden dark:border-zinc-800 dark:bg-zinc-900">
      <div className="grid grid-cols-7 border-b border-zinc-200 bg-zinc-50 text-center text-xs font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-400">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
          <div key={d} className="py-2">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 divide-x divide-y divide-zinc-100 dark:divide-zinc-800">
        {cells.map((d, idx) => {
          if (!d) return <div key={`empty-${idx}`} className="min-h-20 bg-zinc-50/40 dark:bg-zinc-950/30 sm:min-h-28" />
          const iso = d.toISODate()!
          const isPast = iso < today
          const isWeekend = d.weekday >= 6
          const dayBookings = collectDayBookings(resources, d, zone)

          return (
            <div
              key={iso}
              role="button"
              tabIndex={0}
              aria-label={`${d.toFormat('d LLLL')}, ${dayBookings.length} booking${dayBookings.length === 1 ? '' : 's'}`}
              onKeyDown={(e) => {
                if (e.key === 'Enter') onOpenDay(iso)
              }}
              onClick={() => {
                if (!isPast && canBook && dayBookings.length === 0) onNewBooking(iso)
                else onOpenDay(iso)
              }}
              className={cx(
                'group relative flex min-h-20 flex-col items-start p-1.5 text-left transition sm:min-h-28 sm:p-2',
                isWeekend && 'bg-zinc-50/60 dark:bg-zinc-900/60',
                isPast && 'opacity-55',
                iso === today && 'bg-brand-50/50 ring-1 ring-inset ring-brand-300 dark:bg-brand-900/20 dark:ring-brand-700',
                'cursor-pointer hover:bg-brand-50/40 dark:hover:bg-zinc-800/60',
              )}
            >
              <div className="flex w-full items-center justify-between gap-1">
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); onOpenDay(iso) }}
                  className={cx(
                    'rounded px-1 text-xs font-semibold hover:underline',
                    iso === today ? 'text-brand-700 dark:text-brand-300' : 'text-zinc-700 dark:text-zinc-300',
                  )}
                >
                  {d.toFormat('d')}
                </button>
                {!isPast && canBook && (
                  <button
                    type="button"
                    aria-label={`New booking on ${d.toFormat('d LLLL')}`}
                    onClick={(e) => { e.stopPropagation(); onNewBooking(iso) }}
                    className="hidden rounded px-1 text-xs font-medium text-brand-700 opacity-0 transition hover:bg-brand-100 group-hover:opacity-100 sm:inline-block dark:text-brand-300 dark:hover:bg-brand-900/40"
                  >
                    +
                  </button>
                )}
              </div>

              {/* Mobile (<640px): colored dots */}
              {dayBookings.length > 0 && (
                <div className="mt-1.5 flex items-center gap-1 sm:hidden">
                  {dayBookings.slice(0, 3).map(({ block: b }, i) => (
                    <span
                      key={b.id ?? i}
                      className={cx(
                        'size-2 rounded-full',
                        b.status === 'pending' ? 'bg-amber-500' : b.mine ? 'bg-brand-600' : 'bg-zinc-400',
                      )}
                    />
                  ))}
                  {dayBookings.length > 3 && <span className="text-[10px] text-zinc-500">+{dayBookings.length - 3}</span>}
                </div>
              )}

              {/* Desktop / Tablet: compact chips */}
              <div className="mt-1 hidden w-full space-y-1 sm:block">
                {dayBookings.slice(0, 3).map(({ block: b, resource: res }, i) => {
                  const s = DateTime.fromISO(b.startsAt, { zone }).toFormat('HH:mm')
                  const e = DateTime.fromISO(b.endsAt, { zone }).toFormat('HH:mm')
                  const text = b.status === 'pending' ? 'Pending' : b.mine ? (b.title ?? 'Booked') : 'Booked'
                  const label = showResourceName ? `${s}–${e} ${res.name}: ${text}` : `${s}–${e} ${text}`
                  return (
                    <button
                      key={b.id ?? `${b.startsAt}-${i}`}
                      type="button"
                      title={label}
                      onClick={(ev) => { ev.stopPropagation(); onSelectBooking(b, res) }}
                      className={cx(
                        'block w-full truncate rounded px-1.5 py-0.5 text-left text-[10px] font-medium transition hover:brightness-95',
                        i === 2 && 'hidden lg:block',
                        b.status === 'pending'
                          ? 'hatch border border-amber-500 bg-amber-100 text-amber-950'
                          : b.mine
                            ? 'bg-brand-600 text-white'
                            : 'bg-zinc-200 text-zinc-800 dark:bg-zinc-700 dark:text-zinc-200',
                      )}
                    >
                      {label}
                    </button>
                  )
                })}
                {dayBookings.length > 2 && (
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); onOpenDay(iso) }}
                    className="block text-[10px] font-medium text-brand-700 hover:underline lg:hidden dark:text-brand-300"
                  >
                    +{dayBookings.length - 2} more
                  </button>
                )}
                {dayBookings.length > 3 && (
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); onOpenDay(iso) }}
                    className="hidden text-[10px] font-medium text-brand-700 hover:underline lg:block dark:text-brand-300"
                  >
                    +{dayBookings.length - 3} more
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </Card>
  )
}

function DayPanelModal({
  date, zone, resources, canBook, onNewBooking, onSelectBooking, onClose,
}: {
  date: string
  zone: string
  resources: AvailabilityResource[]
  canBook: boolean
  onNewBooking: () => void
  onSelectBooking: (block: BusyBlock, resource: AvailabilityResource) => void
  onClose: () => void
}) {
  const dt = DateTime.fromISO(date, { zone })
  const dayBookings = collectDayBookings(resources, dt, zone)
  const isPast = date < todayIn(zone)

  return (
    <Modal
      open
      onClose={onClose}
      title={dt.toFormat('cccc, d LLLL yyyy')}
      footer={
        <>
          {!isPast && canBook && <Button variant="primary" onClick={onNewBooking}>+ New booking</Button>}
          <Button onClick={onClose}>Close</Button>
        </>
      }
    >
      {dayBookings.length === 0 ? (
        <p className="text-sm text-zinc-500">No bookings on this day.</p>
      ) : (
        <ul className="max-h-80 space-y-2 overflow-y-auto">
          {dayBookings.map(({ block: b, resource: res }, i) => {
            const s = DateTime.fromISO(b.startsAt, { zone }).toFormat('HH:mm')
            const e = DateTime.fromISO(b.endsAt, { zone }).toFormat('HH:mm')
            return (
              <li key={b.id ?? i}>
                <button
                  type="button"
                  onClick={() => onSelectBooking(b, res)}
                  className="flex w-full items-center justify-between gap-3 rounded-lg border border-zinc-200 px-3 py-2 text-left text-sm transition hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                      {b.mine ? (b.title ?? 'Your booking') : 'Booked'}
                    </p>
                    <p className="truncate text-xs text-zinc-500">
                      {s}–{e} ({zoneAbbr(zone)}) · {res.name}
                    </p>
                  </div>
                  <Badge tone={b.status === 'confirmed' ? 'green' : 'amber'}>{b.status}</Badge>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Modal>
  )
}

function BookingDrawer({
  office, resource, block, onClose,
}: {
  office: Office
  resource: AvailabilityResource
  block: BusyBlock
  onClose: () => void
}) {
  const { me } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()
  const startDt = DateTime.fromISO(block.startsAt, { zone: office.timezone })
  const endDt = DateTime.fromISO(block.endsAt, { zone: office.timezone })
  const mins = Math.round(endDt.diff(startDt, 'minutes').minutes)
  const canCancel = Boolean(block.id && (block.mine || me!.role === 'admin' || me!.role === 'site_manager'))

  const cancel = useMutation({
    mutationFn: () => api.post(`/bookings/${block.id}/cancel`),
    onSuccess: () => {
      toast('Booking cancelled')
      void qc.invalidateQueries({ queryKey: ['availability'] })
      void qc.invalidateQueries({ queryKey: ['bookings'] })
      onClose()
    },
    onError: (e) => toast(e instanceof Error ? e.message : 'Failed to cancel', 'err'),
  })

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-zinc-900/30" onClick={onClose}>
      <aside className="flex h-full w-full max-w-md flex-col bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between border-b border-zinc-100 pb-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Booking details</p>
            <h2 className="mt-1 text-lg font-semibold text-zinc-900">{block.mine ? (block.title ?? 'Your booking') : 'Reserved slot'}</h2>
          </div>
          <Button size="sm" variant="ghost" onClick={onClose}>✕</Button>
        </div>

        <dl className="mt-5 flex-1 space-y-3 text-sm">
          {block.id && (
            <div className="flex justify-between gap-2">
              <dt className="text-zinc-500">Booking ID</dt>
              <dd className="font-mono text-xs text-zinc-700">{block.id}</dd>
            </div>
          )}
          <div className="flex justify-between gap-2">
            <dt className="text-zinc-500">Resource</dt>
            <dd className="font-medium text-zinc-900">{resource.name}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-zinc-500">Office</dt>
            <dd className="text-zinc-900">{office.name}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-zinc-500">Date</dt>
            <dd className="text-zinc-900">{startDt.toFormat('cccc, d LLLL yyyy')}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-zinc-500">Time</dt>
            <dd className="text-zinc-900">{startDt.toFormat('hh:mm a')} – {endDt.toFormat('hh:mm a')} ({zoneAbbr(office.timezone)})</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-zinc-500">Duration</dt>
            <dd className="text-zinc-900">{mins} minutes (+15m cleanup)</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-zinc-500">Status</dt>
            <dd><Badge tone={block.status === 'confirmed' ? 'green' : 'amber'}>{block.status}</Badge></dd>
          </div>
        </dl>

        <div className="flex justify-end gap-2 border-t border-zinc-100 pt-4">
          {canCancel && (
            <Button variant="danger" loading={cancel.isPending} onClick={() => cancel.mutate()}>
              Cancel booking
            </Button>
          )}
          <Button onClick={onClose}>Close</Button>
        </div>
      </aside>
    </div>
  )
}

function BookingModal({ office, type, resource, initial, onClose }: { office: Office; type: 'room' | 'equipment'; resource: AvailabilityResource; initial: Slot; onClose: () => void }) {
  const { me } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(initial.date)
  const [start, setStart] = useState(initial.start)
  const [end, setEnd] = useState(initial.end)
  const [rec, setRec] = useState<'none' | 'daily' | 'weekly'>('none')
  const [until, setUntil] = useState(addDaysTo(initial.date, 28))
  const [weekdaysOnly, setWeekdaysOnly] = useState(false)
  const [people, setPeople] = useState<string[]>([])
  const [search, setSearch] = useState('')

  const dir = useQuery({ queryKey: ['directory'], queryFn: () => api.get<{ items: { id: string; name: string }[] }>('/users/directory'), staleTime: 60_000 })
  const durationMins = toMin(end) - toMin(start)
  const validTimes = durationMins > 0
  const maxUntil = addDaysTo(date, rec === 'weekly' ? 77 : 83)
  const untilOk = rec === 'none' || (until >= date && until <= maxUntil)

  const check = useQuery({
    queryKey: ['check', office.id, resource.id, date, start, end],
    enabled: validTimes,
    queryFn: () => api.get<{ available: boolean; reason: string | null; weeklyUsage: Usage; wouldExceedWeeklyLimit: boolean }>('/availability/check', { officeId: office.id, type, resourceId: resource.id, date, startTime: start, endTime: end }),
    retry: false,
  })

  const m = useMutation({
    mutationFn: () => api.post<{ bookings: { status: string }[] }>('/bookings', {
      officeId: office.id, [type === 'room' ? 'roomId' : 'equipmentId']: resource.id,
      title, date, startTime: start, endTime: end, participantIds: people,
      recurrence: rec === 'none' ? undefined : { frequency: rec, untilDate: until, weekdaysOnly: rec === 'daily' && weekdaysOnly ? true : undefined },
    }),
    onSuccess: (r) => {
      const pending = r.bookings[0]?.status === 'pending'
      toast(pending ? `Request sent for approval (${r.bookings.length} slot${r.bookings.length > 1 ? 's' : ''} held for 24h)` : r.bookings.length > 1 ? `${r.bookings.length} bookings created` : 'Booking confirmed')
      void qc.invalidateQueries({ queryKey: ['availability'] }); void qc.invalidateQueries({ queryKey: ['bookings'] }); void qc.invalidateQueries({ queryKey: ['usage'] })
      onClose()
    },
  })

  const colleagues = (dir.data?.items ?? []).filter((u) => u.id !== me!.id && u.name.toLowerCase().includes(search.toLowerCase()))
  const usage = check.data?.weeklyUsage
  const unavailable = check.data && !check.data.available

  return (
    <Modal open onClose={onClose} wide title={`Book ${resource.name}`}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={m.isPending} disabled={!title.trim() || !validTimes || !untilOk || !!unavailable} onClick={() => m.mutate()}>{resource.requiresApproval ? 'Request approval' : rec === 'none' ? 'Confirm booking' : 'Create series'}</Button></>}>
      <InlineError error={m.error} details={errorDetails(m.error)} />
      <p className="text-xs text-zinc-500">{office.name} · {office.timezone} ({zoneAbbr(office.timezone)}) · 15-minute cleanup gap applies after every booking.</p>
      {resource.requiresApproval && <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">This equipment needs Site Manager approval. Your request reserves the slot for up to 24 hours; if nobody decides by then it expires automatically.</p>}
      <Field label="Booking title"><input className={inputCls} autoFocus maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Sprint planning" /></Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label={`Date (${zoneAbbr(office.timezone)})`}><input className={inputCls} type="date" value={date} min={todayIn(office.timezone)} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Start"><select className={inputCls} value={start} onChange={(e) => setStart(e.target.value)}>{TIMES.map((t) => <option key={t}>{t}</option>)}</select></Field>
        <Field label="End"><select className={inputCls} value={end} onChange={(e) => setEnd(e.target.value)}>{TIMES.map((t) => <option key={t}>{t}</option>)}</select></Field>
      </div>
      {validTimes && <p className="text-xs text-zinc-500">Duration: {durationMins} minutes</p>}
      {!validTimes && <p className="text-sm text-red-700">End time must be after the start time.</p>}
      {validTimes && check.isLoading && <p className="text-sm text-zinc-500">Checking availability…</p>}
      {unavailable && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{check.data!.reason === 'in_the_past' ? 'That time is in the past.' : 'Not available — it overlaps another booking or its 15-minute cleanup gap.'}</p>}
      {check.data?.available && <p className="text-sm text-emerald-700">✓ Slot is free</p>}
      {check.error && <InlineError error={check.error} />}
      {usage && usage.limitSeconds !== null && (
        <p className={cx('text-sm', check.data?.wouldExceedWeeklyLimit ? 'text-amber-700' : 'text-zinc-500')}>
          Weekly allowance in this office: {hours(usage.usedSeconds)} of {hours(usage.limitSeconds)} used{check.data?.wouldExceedWeeklyLimit && ' — this booking would exceed your limit'}.
        </p>
      )}

      <fieldset className="rounded-lg border border-zinc-200 p-3">
        <legend className="px-1 text-xs font-medium text-zinc-700">Repeat</legend>
        <div className="flex flex-wrap items-center gap-3">
          <select aria-label="Repeat" className={cx(inputCls, 'w-auto')} value={rec} onChange={(e) => { const v = e.target.value as typeof rec; setRec(v); setUntil(addDaysTo(date, v === 'weekly' ? 28 : 13)) }}>
            <option value="none">Does not repeat</option><option value="daily">Daily</option><option value="weekly">Weekly</option>
          </select>
          {rec !== 'none' && <label className="flex items-center gap-2 text-sm">until <input className={cx(inputCls, 'w-auto')} type="date" value={until} min={date} max={maxUntil} onChange={(e) => setUntil(e.target.value)} /></label>}
          {rec === 'daily' && <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={weekdaysOnly} onChange={(e) => setWeekdaysOnly(e.target.checked)} />Weekdays only</label>}
        </div>
        {rec !== 'none' && <p className="mt-2 text-xs text-zinc-500">Repeats at the same office-local time even when clocks change (daylight saving). Limited to 12 weeks. If any date conflicts, nothing is booked.</p>}
        {!untilOk && <p className="mt-1 text-xs text-red-700">Choose an end date within 12 weeks of the start.</p>}
      </fieldset>

      <details className="rounded-lg border border-zinc-200 p-3">
        <summary className="cursor-pointer text-sm font-medium">Participants {people.length > 0 && <span className="text-zinc-500">({people.length})</span>}</summary>
        {type === 'room' && resource.capacity && <p className="mt-2 text-xs text-zinc-500">Room seats {resource.capacity} including you.</p>}
        <input className={cx(inputCls, 'mt-2')} placeholder="Search colleagues" value={search} onChange={(e) => setSearch(e.target.value)} />
        <ul className="mt-2 max-h-40 overflow-y-auto">
          {dir.isLoading && <li className="py-1 text-sm text-zinc-500">Loading…</li>}
          {colleagues.slice(0, 50).map((u) => (
            <li key={u.id}><label className="flex items-center gap-2 py-1 text-sm"><input type="checkbox" checked={people.includes(u.id)} onChange={(e) => setPeople((p) => e.target.checked ? [...p, u.id] : p.filter((x) => x !== u.id))} />{u.name}</label></li>
          ))}
          {!dir.isLoading && colleagues.length === 0 && <li className="py-1 text-sm text-zinc-500">No matching colleagues.</li>}
        </ul>
      </details>
    </Modal>
  )
}
