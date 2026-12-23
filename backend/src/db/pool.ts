import pg from 'pg';
import { env } from '../config/env.js';

// Return int8 (COUNT) as number - all counts here are far below 2^53.
pg.types.setTypeParser(20, (v) => Number(v));

export function sanitizeDatabaseUrl(rawUrl: string): string {
  const u = new URL(rawUrl);
  u.searchParams.delete('sslmode');
  u.searchParams.delete('ssl');
  u.searchParams.delete('sslrootcert');
  return u.toString();
}

export const pool = new pg.Pool({
  connectionString: sanitizeDatabaseUrl(env.DATABASE_URL),
  max: env.DB_POOL_MAX,
  ssl: env.DATABASE_SSL ? { rejectUnauthorized: env.DATABASE_SSL_REJECT_UNAUTHORIZED } : undefined,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 15_000,
});

export type Db = pg.Pool | pg.PoolClient;

export async function query<T extends pg.QueryResultRow = any>(
  sql: string,
  params: unknown[] = [],
  db: Db = pool,
): Promise<pg.QueryResult<T>> {
  return db.query<T>(sql, params as any[]);
}

const RETRYABLE = new Set(['40P01', '40001']); // deadlock_detected, serialization_failure

/**
 * Run `fn` inside a transaction on a single connection.
 * Everything inside must use the supplied client (never the pool) so locks/constraints behave as one unit
 * and so a burst of concurrent requests cannot deadlock the pool.
 *
 * If PostgreSQL aborts the transaction as a deadlock victim / serialization failure, nothing has been committed,
 * so it is safe to run `fn` again from scratch (bounded, with jitter). After a retry the competing transaction has
 * usually committed, so the caller gets a clean domain error (e.g. 409 booking_conflict) instead of a 500.
 */
export async function withTx<T>(fn: (c: pg.PoolClient) => Promise<T>, maxAttempts = 4): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const out = await fn(client);
      await client.query('COMMIT');
      return out;
    } catch (e) {
      try {
        await client.query('ROLLBACK');
      } catch {
        /* connection is already broken; release below */
      }
      const code = (e as any)?.code as string | undefined;
      if (code && RETRYABLE.has(code) && attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 5 + Math.random() * 25 * attempt));
        continue;
      }
      throw e;
    } finally {
      client.release();
    }
  }
}

export const isPgError = (e: unknown, code: string, constraint?: string): boolean =>
  typeof e === 'object' &&
  e !== null &&
  (e as any).code === code &&
  (constraint === undefined || (e as any).constraint === constraint);
