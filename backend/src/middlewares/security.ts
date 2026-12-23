import type { NextFunction, Request, Response } from 'express';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { env } from '../config/env.js';
import { forbidden } from '../utils/errors.js';

export interface RateLimitOptions {
  enabled: boolean;
  globalPerMinute: number;
  authPerWindow: number;
  authWindowMinutes: number;
}
export const defaultRateLimits: RateLimitOptions = {
  enabled: !env.isTest,
  globalPerMinute: 300,
  authPerWindow: 20,
  authWindowMinutes: 15,
};

const limitedResponse = {
  error: { code: 'rate_limited', message: 'Too many requests, please slow down and try again later' },
};

export function makeLimiters(o: RateLimitOptions) {
  const pass = (_req: Request, _res: Response, next: NextFunction) => next();
  if (!o.enabled) return { global: pass, auth: pass, authIp: pass };
  return {
    global: rateLimit({ windowMs: 60_000, limit: o.globalPerMinute, standardHeaders: 'draft-7', legacyHeaders: false, validate: { forwardedHeader: false }, message: limitedResponse }),
    // Login: keyed by IP *and* target email, so one attacker cannot lock out a whole office behind a shared NAT,
    // yet guessing passwords for a single account is throttled.
    auth: rateLimit({
      windowMs: o.authWindowMinutes * 60_000,
      limit: o.authPerWindow,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      validate: { forwardedHeader: false },
      message: limitedResponse,
      keyGenerator: (req) => `${ipKeyGenerator(req.ip ?? '')}|${String(req.body?.email ?? '').toLowerCase().slice(0, 320)}`,
    }),
    // Registration / refresh: coarse per-IP limit.
    authIp: rateLimit({
      windowMs: o.authWindowMinutes * 60_000,
      limit: o.authPerWindow * 3,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      validate: { forwardedHeader: false },
      message: limitedResponse,
    }),
  };
}

/**
 * CSRF defence for the cookie-authenticated endpoints (refresh / logout):
 * browsers always attach Origin to cross-origin POSTs, so reject any whose Origin is not on the allow-list.
 * (Requests with no Origin are non-browser clients, which are not CSRF-able.)
 */
export const originGuard = (req: Request, _res: Response, next: NextFunction) => {
  const origin = req.headers.origin;
  if (origin && !env.corsOrigins.includes(origin)) return next(forbidden('Origin not allowed'));
  next();
};
