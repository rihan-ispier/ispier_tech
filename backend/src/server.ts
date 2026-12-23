import { createApp } from './app.js';
import { dbTarget, env } from './config/env.js';
import { migrate } from './db/migrate.js';
import { pool, query } from './db/pool.js';
import { startExpirySweeper } from './services/bookings.service.js';
import { logger } from './utils/logger.js';

function formatDbError(e: unknown): string {
  if (e instanceof AggregateError) {
    const inner = e.errors.map((x: any) => `${x?.code ?? 'ERR'}:${x?.message ?? String(x)}`).join('; ');
    return `AggregateError(${inner})`;
  }
  const err = e as any;
  return err?.code ? `${err.code}: ${err.message}` : String(e);
}

const app = createApp();
const server = app.listen(env.PORT, () => logger.info('api_listening', { port: env.PORT, env: env.NODE_ENV }));

void query('SELECT 1')
  .then(() => logger.info('database_connected', { host: dbTarget.host, database: dbTarget.database }))
  .catch((e) => logger.error('database_connection_failed', { host: dbTarget.host, database: dbTarget.database, err: formatDbError(e) }));

let sweepFailures = 0;
const stopSweeper = startExpirySweeper(env.EXPIRY_SWEEP_INTERVAL_SECONDS, (e) => {
  sweepFailures += 1;
  if (sweepFailures === 1 || sweepFailures % 10 === 0) {
    logger.error('expiry_sweep_failed', { failures: sweepFailures, err: formatDbError(e) });
  }
});

async function shutdown(signal: string) {
  logger.info('shutting_down', { signal });
  stopSweeper();
  server.close(async () => {
    await pool.end().catch(() => {});
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
export { migrate };
