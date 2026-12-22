import { Router, type Response } from 'express';
import { env } from '../config/env.js';
import { originGuard } from '../middlewares/security.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { auditCtx } from '../services/audit.service.js';
import * as auth from '../services/auth.service.js';
import { joinBody, loginBody, registerBody } from './schemas.js';

export const REFRESH_COOKIE = 'rt';
const cookiePath = '/api/v1/auth';

export function setRefreshCookie(res: Response, token: string, expires: Date) {
  res.cookie(REFRESH_COOKIE, token, {
    httpOnly: true, // not readable by JS => XSS cannot steal the long-lived token
    secure: env.cookieSecure,
    sameSite: env.COOKIE_SAMESITE,
    path: cookiePath,
    expires,
  });
}
export const clearRefreshCookie = (res: Response) =>
  res.clearCookie(REFRESH_COOKIE, { httpOnly: true, secure: env.cookieSecure, sameSite: env.COOKIE_SAMESITE, path: cookiePath });

export const sessionBody = (s: auth.Session) => ({
  accessToken: s.accessToken,
  expiresInSeconds: env.ACCESS_TOKEN_TTL_MINUTES * 60,
  user: s.user,
});

export function authRouter(limiters: { auth: import('express').RequestHandler; authIp: import('express').RequestHandler }) {
  const r = Router();

  r.post('/register', limiters.authIp, asyncHandler(async (req, res) => {
    const b = registerBody.parse(req.body);
    const s = await auth.registerCompany(b, auditCtx(req));
    setRefreshCookie(res, s.refreshToken, s.refreshExpiresAt);
    res.status(201).json(sessionBody(s));
  }));

  r.post('/join', limiters.authIp, asyncHandler(async (req, res) => {
    const b = joinBody.parse(req.body);
    const s = await auth.joinCompany(b, auditCtx(req));
    setRefreshCookie(res, s.refreshToken, s.refreshExpiresAt);
    res.status(201).json(sessionBody(s));
  }));

  r.post('/login', limiters.auth, asyncHandler(async (req, res) => {
    const b = loginBody.parse(req.body);
    const s = await auth.login(b.email, b.password, auditCtx(req));
    setRefreshCookie(res, s.refreshToken, s.refreshExpiresAt);
    res.json(sessionBody(s));
  }));

  r.post('/refresh', originGuard, limiters.authIp, asyncHandler(async (req, res) => {
    try {
      const s = await auth.refresh(req.cookies?.[REFRESH_COOKIE], auditCtx(req));
      setRefreshCookie(res, s.refreshToken, s.refreshExpiresAt);
      res.json(sessionBody(s));
    } catch (e) {
      clearRefreshCookie(res);
      throw e;
    }
  }));

  r.post('/logout', originGuard, asyncHandler(async (req, res) => {
    await auth.logout(req.cookies?.[REFRESH_COOKIE], auditCtx(req));
    clearRefreshCookie(res);
    res.status(204).end();
  }));

  return r;
}
