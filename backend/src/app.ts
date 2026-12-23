import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';
import { pool } from './db/pool.js';
import { errorHandler, notFoundHandler } from './middlewares/error.js';
import { defaultRateLimits, makeLimiters, type RateLimitOptions } from './middlewares/security.js';
import { apiRouter } from './routes/api.routes.js';
import { authRouter } from './routes/auth.routes.js';

export function createApp(opts: { rateLimit?: Partial<RateLimitOptions> } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY);

  app.use(helmet());
  app.use(
    cors({
      // Exact-match allow-list. Never reflect arbitrary origins when credentials are enabled.
      origin: (origin, cb) => cb(null, !origin || env.corsOrigins.includes(origin)),
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 600,
    }),
  );
  const limits = makeLimiters({ ...defaultRateLimits, ...opts.rateLimit });
  app.use(limits.global);
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.get('/health', async (req, res) => {
    if (env.LOG_CLIENT_IP_ON_HEALTH) logger.info('health_client_ip', { ip: req.ip });
    try {
      await pool.query('SELECT 1');
      res.json({ status: 'ok' });
    } catch {
      res.status(503).json({ status: 'degraded' });
    }
  });

  app.use('/api/v1/auth', authRouter(limits));
  app.use('/api/v1', apiRouter());

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
