export type Role = 'member' | 'team_lead' | 'site_manager' | 'admin' | 'auditor'
export const ROLE_LABEL: Record<Role, string> = {
  member: 'Member', team_lead: 'Team Lead', site_manager: 'Site Manager', admin: 'Admin', auditor: 'Auditor',
}
export const ROLES: Role[] = ['member', 'team_lead', 'site_manager', 'admin', 'auditor']

export interface Me { id: string; email: string; name: string; role: Role; companyId: string; managedOfficeIds: string[] }
export type ResourceStatus = 'available' | 'maintenance' | 'inactive'
export interface Office { id: string; name: string; city: string; country?: string | null; timezone: string; currency?: string | null; isActive: boolean; managerIds: string[] }
export interface Room { id: string; officeId: string; name: string; capacity: number; description: string | null; isActive: boolean; status?: ResourceStatus; createdAt?: string; updatedAt?: string }
export interface Equipment { id: string; officeId: string; name: string; type: string; requiresApproval: boolean; description: string | null; totalQuantity?: number; isActive: boolean; status?: ResourceStatus; createdAt?: string; updatedAt?: string }
export interface AppUser { id: string; email: string; name: string; role: Role; requestedRole?: Role | null; isActive: boolean; createdAt: string }
export type BookingStatus = 'pending' | 'confirmed' | 'rejected' | 'cancelled' | 'expired'
export interface Booking {
  id: string; officeId: string; officeName: string; timezone: string
  resourceType: 'room' | 'equipment'; resourceId: string; resourceName: string; equipmentType: string | null
  title: string; startsAt: string; endsAt: string; status: BookingStatus; requiresApproval: boolean
  expiresAt: string | null; seriesId: string | null; cancelledAt: string | null; createdAt: string
  user: { id: string; name: string; email: string }
  participants: { id: string; name: string }[]
  lastDecision: null | { decision: string; reason: string | null; decidedAt: string; decidedByName: string | null }
}
export interface Paged<T> { total: number; page: number; pageSize: number; items: T[] }
export interface BusyBlock { id: string | null; startsAt: string; endsAt: string; holdEndsAt: string; status: BookingStatus; mine: boolean; title: string | null }
export interface AvailabilityResource { id: string; name: string; capacity?: number; type?: string; requiresApproval?: boolean; busy: BusyBlock[] }
export interface Availability { office: { id: string; name: string; timezone: string }; from: string; to: string; cleanupGapMinutes: number; resources: AvailabilityResource[] }
export interface AuditItem {
  id: string; action: string; entityType: string | null; entityId: string | null
  metadata: Record<string, unknown>; ip: string | null; createdAt: string
  actor: { id: string; name: string | null; email: string | null } | null
}
export interface Usage { weekStart: string; weekEnd: string; usedSeconds: number; limitSeconds: number | null }
