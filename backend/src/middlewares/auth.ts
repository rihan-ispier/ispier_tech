import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { query } from '../db/pool.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { forbidden, unauthorized } from '../utils/errors.js';
import type { AuthUser, Role } from '../services/permissions.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const ISSUER = 'booking-api';
const AUDIENCE = 'booking-web';

export function signAccessToken(userId: string, companyId: string): string {
  // The token deliberately carries NO role: the role is read from the database on every request,
  // so promotions, demotions and deactivations take effect immediately without re-login.
  return jwt.sign({ cid: companyId }, env.JWT_ACCESS_SECRET, {
    algorithm: 'HS256',
    subject: userId,
    issuer: ISSUER,
    audience: AUDIENCE,
    expiresIn: env.ACCESS_TOKEN_TTL_MINUTES * 60,
  });
}

export const authenticate = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  const h = req.headers.authorization;
  if (!h || !h.startsWith('Bearer ')) throw unauthorized();
  let payload: jwt.JwtPayload;
  try {
    payload = jwt.verify(h.slice(7), env.JWT_ACCESS_SECRET, {
      algorithms: ['HS256'],
      issuer: ISSUER,
      audience: AUDIENCE,
    }) as jwt.JwtPayload;
  } catch (e) {
    if (e instanceof jwt.TokenExpiredError) throw unauthorized('Access token expired', 'token_expired');
    throw unauthorized('Invalid access token', 'invalid_token');
  }
  if (!payload.sub || typeof payload.cid !== 'string') throw unauthorized('Invalid access token', 'invalid_token');

  const { rows } = await query(
    `SELECT id, company_id, email, name, role, is_active FROM users WHERE id = $1 AND company_id = $2`,
    [payload.sub, payload.cid],
  );
  const u = rows[0];
  if (!u || !u.is_active) throw unauthorized('Account is disabled or no longer exists', 'account_disabled');
  req.user = { id: u.id, companyId: u.company_id, email: u.email, name: u.name, role: u.role as Role };
  next();
});

export const requireRole =
  (...roles: Role[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) return next(forbidden(`Requires one of: ${roles.join(', ')}`));
    next();
  };

/** Auditors may read everything in their company but can never change business data. */
export const auditorReadOnly = (req: Request, _res: Response, next: NextFunction) => {
  if (req.user?.role === 'auditor' && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next(forbidden('Auditors have read-only access'));
  }
  next();
};

export const user = (req: Request): AuthUser => {
  if (!req.user) throw unauthorized();
  return req.user;
};
