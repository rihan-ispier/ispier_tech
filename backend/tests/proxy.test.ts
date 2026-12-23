import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

function makeProbeApp(trustProxy: number) {
  const app = express();
  app.set('trust proxy', trustProxy);
  app.get('/ip', (req, res) => res.json({ ip: req.ip }));
  return app;
}

describe('TRUST_PROXY client IP resolution', () => {
  it('uses the right-most hop for TRUST_PROXY=1 (browser -> Render)', async () => {
    const app = makeProbeApp(1);
    const res = await request(app).get('/ip').set('X-Forwarded-For', '9.9.9.9, 203.0.113.50');
    expect(res.body.ip).toBe('203.0.113.50');
  });

  it('uses the second-from-right hop for TRUST_PROXY=2 (browser -> Vercel -> Render) and ignores spoofed left entries', async () => {
    const app = makeProbeApp(2);
    const res = await request(app).get('/ip').set('X-Forwarded-For', '1.2.3.4, 198.51.100.77, 76.76.21.21');
    expect(res.body.ip).toBe('198.51.100.77');
  });
});
