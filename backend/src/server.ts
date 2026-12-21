import { createApp } from './app.js';
import { env } from './config/env.js';
import { migrate } from './db/migrate.js';
import { pool } from './db/pool.js';
import { startExpirySweeper } from './services/bookings.service.js';
import { logger } from './utils/logger.js';

const app = createApp();
const server = app.listen(env.PORT, () => logger.info('api_listening', { port: env.PORT, env: env.NODE_ENV }));
const stopSweeper = startExpirySweeper(env.EXPIRY_SWEEP_INTERVAL_SECONDS, (e) => logger.error('expiry_sweep_failed', { err: String(e) }));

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
