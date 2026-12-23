import 'dotenv/config';
import { z } from 'zod';

const bool = z
  .enum(['true', 'false'])
  .transform((v) => v === 'true');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  DATABASE_SSL: bool.default(false),
  DATABASE_SSL_REJECT_UNAUTHORIZED: bool.default(false),
  DB_POOL_MAX: z.coerce.number().int().min(1).max(200).default(20),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  ACCESS_TOKEN_TTL_MINUTES: z.coerce.number().int().min(1).max(120).default(15),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(14),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  COOKIE_SAMESITE: z.enum(['strict', 'lax', 'none']).default('strict'),
  COOKIE_SECURE: bool.optional(),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  LOG_CLIENT_IP_ON_HEALTH: bool.default(false),
  BCRYPT_COST: z.coerce.number().int().min(4).max(15).default(12),
  EXPIRY_SWEEP_INTERVAL_SECONDS: z.coerce.number().int().min(5).default(60),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  // Never print values (they may be secrets) - only which keys are wrong.
  const problems = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n  ');
  throw new Error(`Invalid environment configuration:\n  ${problems}`);
}

const raw = parsed.data;
const isProd = raw.NODE_ENV === 'production';

export function parseDatabaseUrl(rawUrl: string): { host: string; port: string; database: string } {
  let u: URL;
  try {
    u = new URL(rawUrl);
  } catch {
    throw new Error(
      'DATABASE_URL is invalid: expected postgresql://USER:PASSWORD@HOST:PORT/DB. If your password contains special characters (@ # / ? : %), URL-encode them.',
    );
  }
  if (u.protocol !== 'postgres:' && u.protocol !== 'postgresql:') {
    throw new Error('DATABASE_URL is invalid: protocol must be postgresql:// or postgres://');
  }
  if (!u.hostname || u.hostname === 'base') {
    throw new Error('DATABASE_URL is invalid: missing or placeholder host');
  }
  if (!u.port) {
    throw new Error('DATABASE_URL is invalid: explicit port is required (e.g. :5432)');
  }
  const database = u.pathname.replace(/^\//, '');
  if (!database) {
    throw new Error('DATABASE_URL is invalid: database name is required');
  }
  return { host: u.hostname, port: u.port, database };
}

export const dbTarget = parseDatabaseUrl(raw.DATABASE_URL);

if (isProd && /change-me/i.test(raw.JWT_ACCESS_SECRET)) {
  throw new Error('Refusing to start in production with the placeholder JWT_ACCESS_SECRET');
}
if (isProd && raw.TRUST_PROXY === 0) {
  throw new Error('TRUST_PROXY must be >= 1 in production (1 for Render, 2 for Vercel rewrite -> Render)');
}

export const env = {
  ...raw,
  isProd,
  isTest: raw.NODE_ENV === 'test',
  corsOrigins: raw.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean),
  // Secure cookies are mandatory in production and whenever SameSite=None (browsers require it).
  cookieSecure: raw.COOKIE_SECURE ?? (isProd || raw.COOKIE_SAMESITE === 'none'),
};
export type Env = typeof env;
