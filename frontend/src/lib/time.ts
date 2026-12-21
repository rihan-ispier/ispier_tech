import { DateTime } from 'luxon'

export const inZone = (iso: string, zone: string) => DateTime.fromISO(iso, { zone })
export const fmtTime = (iso: string, zone: string) => inZone(iso, zone).toFormat('HH:mm')
export const fmtDate = (iso: string, zone: string) => inZone(iso, zone).toFormat('ccc d LLL yyyy')
export const fmtRange = (s: string, e: string, zone: string) => `${fmtDate(s, zone)} · ${fmtTime(s, zone)}–${fmtTime(e, zone)}`
export const todayIn = (zone: string) => DateTime.now().setZone(zone).toISODate()!
export const mondayOf = (isoDate: string, zone: string) => DateTime.fromISO(isoDate, { zone }).startOf('week').toISODate()!
export const addDaysTo = (isoDate: string, n: number) => DateTime.fromISO(isoDate, { zone: 'utc' }).plus({ days: n }).toISODate()!
export const zoneAbbr = (zone: string) => DateTime.now().setZone(zone).toFormat('ZZZZ')
export const nowIn = (zone: string) => DateTime.now().setZone(zone).toFormat('ccc HH:mm')

export function untilExpiry(iso: string | null): string | null {
  if (!iso) return null
  const ms = new Date(iso).getTime() - Date.now()
  if (ms <= 0) return 'expired'
  const h = Math.floor(ms / 3_600_000)
  const m = Math.floor((ms % 3_600_000) / 60_000)
  return h > 0 ? `${h}h ${m}m left` : `${m}m left`
}
export const hours = (secs: number) => `${Math.round((secs / 3600) * 100) / 100}h`
