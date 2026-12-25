import { Router } from 'express';
import { authenticate, auditorReadOnly, requireRole, user } from '../middlewares/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { auditCtx, listAuditLogs, parsePage } from '../services/audit.service.js';
import * as auth from '../services/auth.service.js';
import * as users from '../services/users.service.js';
import * as offices from '../services/offices.service.js';
import * as resources from '../services/resources.service.js';
import * as bookings from '../services/bookings.service.js';
import * as availability from '../services/availability.service.js';
import { BOOKING_ROLES } from '../services/permissions.js';
import { forbidden } from '../utils/errors.js';
import { setRefreshCookie, sessionBody } from './auth.routes.js';
import * as S from './schemas.js';

export function apiRouter() {
  const r = Router();
  r.use(authenticate);
r.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

  // ------------------------------------------------------------------ /me (allowed for every role, incl. auditors)
  r.get('/me', asyncHandler(async (req, res) => res.json(await users.getMe(user(req)))));
  r.patch('/me', asyncHandler(async (req, res) => {
    res.json(await users.updateMe(user(req), S.updateMeBody.parse(req.body).name, auditCtx(req)));
  }));
  r.post('/me/password', asyncHandler(async (req, res) => {
    const u = user(req);
    const b = S.changePasswordBody.parse(req.body);
    const s = await auth.changeOwnPassword(u.id, u.companyId, b.currentPassword, b.newPassword, auditCtx(req));
    setRefreshCookie(res, s.refreshToken, s.refreshExpiresAt);
    res.json(sessionBody(s));
  }));

  // Everything below is business data: auditors can read but never write.
  r.use(auditorReadOnly);

  // ------------------------------------------------------------------ users
  r.get('/users/directory', asyncHandler(async (req, res) => res.json({ items: await users.directory(user(req).companyId) })));
  r.get('/users', requireRole('admin', 'auditor'), asyncHandler(async (req, res) => {
    const q = S.listUsersQuery.parse(req.query);
    res.json(await users.listUsers(user(req).companyId, q, parsePage(q)));
  }));
  r.post('/users', requireRole('admin'), asyncHandler(async (req, res) => {
    res.status(201).json(await users.createUser(user(req), S.createUserBody.parse(req.body), auditCtx(req)));
  }));
  r.patch('/users/:id', requireRole('admin'), asyncHandler(async (req, res) => {
    const { id } = S.idParam.parse(req.params);
    res.json(await users.updateUser(user(req), id, S.updateUserBody.parse(req.body), auditCtx(req)));
  }));
  r.post('/users/:id/password', requireRole('admin'), asyncHandler(async (req, res) => {
    const { id } = S.idParam.parse(req.params);
    await users.adminResetPassword(user(req), id, S.resetPasswordBody.parse(req.body).password, auditCtx(req));
    res.status(204).end();
  }));
  r.post('/users/:id/role-request', requireRole('admin'), asyncHandler(async (req, res) => {
    const { id } = S.idParam.parse(req.params);
    const b = S.roleDecisionBody.parse(req.body);
    res.json(await users.decideRoleRequest(user(req), id, b.decision, auditCtx(req)));
  }));

  r.get('/company/join-code', requireRole('admin'), asyncHandler(async (req, res) => {
    res.json(await users.getCompanyJoinCode(user(req).companyId));
  }));
  r.post('/company/join-code/regenerate', requireRole('admin'), asyncHandler(async (req, res) => {
    res.json(await users.regenerateJoinCode(user(req), auditCtx(req)));
  }));
  r.delete('/company/join-code', requireRole('admin'), asyncHandler(async (req, res) => {
    res.json(await users.disableJoinCode(user(req), auditCtx(req)));
  }));

  // ---------------------------------------------------------------- offices
  r.get('/offices', asyncHandler(async (req, res) => {
    const u = user(req);
    const includeInactive = u.role === 'admin' || u.role === 'auditor';
    res.json({ items: await offices.listOffices(u.companyId, includeInactive) });
  }));
  r.get('/offices/:id', asyncHandler(async (req, res) => {
    res.json(await offices.getOffice(user(req).companyId, S.idParam.parse(req.params).id));
  }));
  r.post('/offices', requireRole('admin'), asyncHandler(async (req, res) => {
    const u = user(req);
    res.status(201).json(await offices.createOffice(u.companyId, u.id, S.officeBody.parse(req.body), auditCtx(req)));
  }));
  r.patch('/offices/:id', requireRole('admin'), asyncHandler(async (req, res) => {
    const u = user(req);
    res.json(await offices.updateOffice(u.companyId, u.id, S.idParam.parse(req.params).id, S.officePatch.parse(req.body), auditCtx(req)));
  }));
  r.delete('/offices/:id', requireRole('admin'), asyncHandler(async (req, res) => {
    const u = user(req);
    await offices.deleteOffice(u.companyId, u.id, S.idParam.parse(req.params).id, auditCtx(req));
    res.status(204).end();
  }));
  r.put('/offices/:id/managers', requireRole('admin'), asyncHandler(async (req, res) => {
    const u = user(req);
    res.json(await offices.setOfficeManagers(u.companyId, u.id, S.idParam.parse(req.params).id, S.managersBody.parse(req.body).userIds, auditCtx(req)));
  }));

  // ------------------------------------------------------------------ rooms
  const canSeeInactive = (role: string) => role === 'admin' || role === 'auditor' || role === 'site_manager';
  r.get('/rooms', asyncHandler(async (req, res) => {
    const u = user(req);
    const q = S.resourceListQuery.parse(req.query);
    res.json({ items: await resources.listRooms(u.companyId, { officeId: q.officeId, includeInactive: !!q.includeInactive && canSeeInactive(u.role) }) });
  }));
  r.post('/rooms', requireRole('admin', 'site_manager'), asyncHandler(async (req, res) => {
    res.status(201).json(await resources.createRoom(user(req), S.roomBody.parse(req.body), auditCtx(req)));
  }));
  r.patch('/rooms/:id', requireRole('admin', 'site_manager'), asyncHandler(async (req, res) => {
    res.json(await resources.updateRoom(user(req), S.idParam.parse(req.params).id, S.roomPatch.parse(req.body), auditCtx(req)));
  }));
  r.delete('/rooms/:id', requireRole('admin', 'site_manager'), asyncHandler(async (req, res) => {
    await resources.deleteRoom(user(req), S.idParam.parse(req.params).id, auditCtx(req));
    res.status(204).end();
  }));

  // -------------------------------------------------------------- equipment
  r.get('/equipment', asyncHandler(async (req, res) => {
    const u = user(req);
    const q = S.resourceListQuery.parse(req.query);
    res.json({ items: await resources.listEquipment(u.companyId, { officeId: q.officeId, includeInactive: !!q.includeInactive && canSeeInactive(u.role) }) });
  }));
  r.post('/equipment', requireRole('admin', 'site_manager'), asyncHandler(async (req, res) => {
    res.status(201).json(await resources.createEquipment(user(req), S.equipmentBody.parse(req.body), auditCtx(req)));
  }));
  r.patch('/equipment/:id', requireRole('admin', 'site_manager'), asyncHandler(async (req, res) => {
    res.json(await resources.updateEquipment(user(req), S.idParam.parse(req.params).id, S.equipmentPatch.parse(req.body), auditCtx(req)));
  }));
  r.delete('/equipment/:id', requireRole('admin', 'site_manager'), asyncHandler(async (req, res) => {
    await resources.deleteEquipment(user(req), S.idParam.parse(req.params).id, auditCtx(req));
    res.status(204).end();
  }));

  // ----------------------------------------------------------- availability
  r.get('/availability', asyncHandler(async (req, res) => {
    res.json(await availability.getAvailability(user(req), S.availabilityQuery.parse(req.query)));
  }));
  r.get('/availability/check', asyncHandler(async (req, res) => {
    res.json(await availability.checkSlot(user(req), S.checkQuery.parse(req.query)));
  }));
  r.get('/bookings/usage', asyncHandler(async (req, res) => {
    const q = S.usageQuery.parse(req.query);
    res.json(await bookings.getWeeklyUsage(user(req), q.officeId, q.date));
  }));

  // --------------------------------------------------------------- bookings
  r.get('/bookings', asyncHandler(async (req, res) => {
    const q = S.listBookingsQuery.parse(req.query);
    res.json(await bookings.listBookings(user(req), q, parsePage(q)));
  }));
  r.post('/bookings', requireRole(...BOOKING_ROLES), asyncHandler(async (req, res) => {
    const out = await bookings.createBooking(user(req), S.createBookingBody.parse(req.body), auditCtx(req));
    res.status(201).json(out);
  }));
  r.get('/bookings/:id', asyncHandler(async (req, res) => {
    res.json(await bookings.getBooking(user(req), S.idParam.parse(req.params).id));
  }));
  r.post('/bookings/:id/cancel', requireRole(...BOOKING_ROLES), asyncHandler(async (req, res) => {
    const { id } = S.idParam.parse(req.params);
    const { scope } = S.cancelBody.parse(req.body ?? {});
    res.json({ bookings: await bookings.cancelBooking(user(req), id, scope, auditCtx(req)) });
  }));

  // -------------------------------------------------------------- approvals
  r.get('/approvals', asyncHandler(async (req, res) => {
    const q = S.approvalsQuery.parse(req.query);
    res.json(await bookings.listApprovals(user(req), q.status, parsePage(q), q.officeId));
  }));
  r.post('/approvals/:id/decision', asyncHandler(async (req, res) => {
    const { id } = S.idParam.parse(req.params);
    const u = user(req);
    // Cheap early rejection; the authoritative office-level check happens inside the transaction.
    if (u.role !== 'site_manager' && u.role !== 'admin') throw forbidden('Only Site Managers or Admins can approve or reject requests');
    res.json({ bookings: await bookings.decideBooking(u, id, S.decisionBody.parse(req.body), auditCtx(req)) });
  }));

  // -------------------------------------------------------------- audit logs
  r.get('/audit-logs', requireRole('admin', 'auditor'), asyncHandler(async (req, res) => {
    const q = S.auditQuery.parse(req.query);
    res.json(await listAuditLogs(user(req).companyId, q, parsePage(q)));
  }));

  return r;
}
