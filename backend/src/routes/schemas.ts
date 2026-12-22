import { z } from 'zod';
import { ROLES } from '../services/permissions.js';

export const uuid = z.uuid();
export const roleSchema = z.enum(ROLES as [string, ...string[]]) as unknown as z.ZodType<import('../services/permissions.js').Role>;
export const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD').refine((s) => !Number.isNaN(Date.parse(s + 'T00:00:00Z')), 'Invalid date');
export const timeStr = z.string().regex(/^([01]\d|2[0-3]):(00|15|30|45)$/, 'Use HH:mm on a 15-minute boundary');

// bcrypt silently ignores bytes past 72, so reject longer passwords instead of truncating them.
export const password = z
  .string()
  .min(10, 'Password must be at least 10 characters')
  .refine((p) => Buffer.byteLength(p) <= 72, 'Password must be at most 72 bytes')
  .refine((p) => /[a-zA-Z]/.test(p) && /[0-9]/.test(p), 'Password must contain letters and numbers');

export const email = z.email().max(320).transform((s) => s.trim().toLowerCase());
const name = z.string().trim().min(1).max(200);

export const joinRoleSchema = z.enum(['member', 'team_lead', 'site_manager', 'auditor']);
export const registerBody = z.object({ companyName: name, name, email, password });
export const joinBody = z.object({ name, email, password, joinCode: z.string().trim().min(1).max(64), role: joinRoleSchema });
export const roleDecisionBody = z.object({ decision: z.enum(['approve', 'decline']) });
export const loginBody = z.object({ email: z.string().trim().min(1).max(320), password: z.string().min(1).max(200) });
export const changePasswordBody = z.object({ currentPassword: z.string().min(1).max(200), newPassword: password });
export const updateMeBody = z.object({ name });

export const createUserBody = z.object({ email, name, password, role: roleSchema });
export const updateUserBody = z
  .object({ name: name.optional(), role: roleSchema.optional(), isActive: z.boolean().optional() })
  .refine((o) => Object.keys(o).length > 0, 'Nothing to update');
export const resetPasswordBody = z.object({ password });
export const listUsersQuery = z.object({
  q: z.string().trim().max(100).optional(),
  role: roleSchema.optional(),
  isActive: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
});

export const officeBody = z.object({ name, city: name, country: z.string().min(1).max(120).optional(), timezone: z.string().min(1).max(64), currency: z.string().min(1).max(10).optional() });
export const officePatch = officeBody.partial().extend({ isActive: z.boolean().optional() }).refine((o) => Object.keys(o).length > 0, 'Nothing to update');
export const managersBody = z.object({ userIds: z.array(uuid).max(100) });

const flag = z.enum(['true', 'false']).transform((v) => v === 'true');
const resourceStatus = z.enum(['available', 'maintenance', 'inactive']);
export const resourceListQuery = z.object({ officeId: uuid.optional(), includeInactive: flag.optional() });
export const roomBody = z.object({ officeId: uuid, name, capacity: z.number().int().min(1).max(10000), description: z.string().max(1000).optional(), status: resourceStatus.optional() });
export const roomPatch = z
  .object({ name: name.optional(), capacity: z.number().int().min(1).max(10000).optional(), description: z.string().max(1000).nullable().optional(), isActive: z.boolean().optional(), status: resourceStatus.optional() })
  .refine((o) => Object.keys(o).length > 0, 'Nothing to update');
const equipmentType = z.string().regex(/^[a-z0-9_]{2,40}$/, 'Use lowercase letters, digits and underscores (e.g. 3d_printer)');
export const equipmentBody = z.object({ officeId: uuid, name, type: equipmentType, requiresApproval: z.boolean().optional(), description: z.string().max(1000).optional(), totalQuantity: z.number().int().min(1).max(10000).optional(), status: resourceStatus.optional() });
export const equipmentPatch = z
  .object({ name: name.optional(), type: equipmentType.optional(), requiresApproval: z.boolean().optional(), description: z.string().max(1000).nullable().optional(), isActive: z.boolean().optional(), totalQuantity: z.number().int().min(1).max(10000).optional(), status: resourceStatus.optional() })
  .refine((o) => Object.keys(o).length > 0, 'Nothing to update');

export const createBookingBody = z
  .object({
    officeId: uuid,
    roomId: uuid.optional(),
    equipmentId: uuid.optional(),
    title: z.string().trim().min(1).max(200),
    date: dateStr,
    startTime: timeStr,
    endTime: timeStr,
    participantIds: z.array(uuid).max(200).optional(),
    recurrence: z.object({ frequency: z.enum(['daily', 'weekly']), untilDate: dateStr, weekdaysOnly: z.boolean().optional() }).optional(),
  })
  .refine((b) => (b.roomId ? 1 : 0) + (b.equipmentId ? 1 : 0) === 1, { message: 'Provide exactly one of roomId or equipmentId', path: ['roomId'] })
  .refine((b) => b.startTime < b.endTime, { message: 'endTime must be after startTime', path: ['endTime'] });

export const listBookingsQuery = z.object({
  scope: z.enum(['mine', 'all']).default('mine'),
  when: z.enum(['upcoming', 'past']).optional(),
  status: z.string().optional().transform((s) => (s ? s.split(',') : undefined)).pipe(z.array(z.enum(['pending', 'confirmed', 'rejected', 'cancelled', 'expired'])).optional()),
  officeId: uuid.optional(),
  resourceType: z.enum(['room', 'equipment']).optional(),
  resourceId: uuid.optional(),
  seriesId: uuid.optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  order: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
});
export const cancelBody = z.object({ scope: z.enum(['single', 'series']).default('single') }).default({ scope: 'single' });

export const availabilityQuery = z.object({
  officeId: uuid,
  from: dateStr,
  days: z.coerce.number().int().min(1).max(31).default(7),
  type: z.enum(['room', 'equipment']).default('room'),
  resourceId: uuid.optional(),
});
export const checkQuery = z.object({ officeId: uuid, type: z.enum(['room', 'equipment']), resourceId: uuid, date: dateStr, startTime: timeStr, endTime: timeStr });
export const usageQuery = z.object({ officeId: uuid, date: dateStr });

export const approvalsQuery = z.object({
  status: z.enum(['pending', 'confirmed', 'rejected', 'expired', 'cancelled', 'all']).default('pending'),
  officeId: uuid.optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
});
export const decisionBody = z
  .object({ decision: z.enum(['approved', 'rejected']), reason: z.string().trim().max(1000).optional(), applyToSeries: z.boolean().optional() })
  .refine((b) => b.decision !== 'rejected' || (b.reason && b.reason.length >= 3), { message: 'A reason (min 3 characters) is required when rejecting', path: ['reason'] });

export const auditQuery = z.object({
  action: z.string().max(100).optional(),
  actorId: uuid.optional(),
  entityType: z.string().max(50).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
});
export const idParam = z.object({ id: uuid });
