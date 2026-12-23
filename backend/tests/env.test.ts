import { describe, expect, it } from 'vitest';
import { parseDatabaseUrl } from '../src/config/env.js';
import { sanitizeDatabaseUrl } from '../src/db/pool.js';

describe('DATABASE_URL validation and SSL sanitization', () => {
  it('accepts valid postgresql URL and extracts host, port, database', () => {
    const res = parseDatabaseUrl('postgresql://user:pass@aws-0-ap-south-1.pooler.supabase.com:5432/postgres');
    expect(res).toEqual({
      host: 'aws-0-ap-south-1.pooler.supabase.com',
      port: '5432',
      database: 'postgres',
    });
  });

  it('rejects placeholder host "base" and malformed URLs', () => {
    expect(() => parseDatabaseUrl('postgresql://user:pass@base:5432/postgres')).toThrow(/placeholder host/i);
    expect(() => parseDatabaseUrl('not-a-url')).toThrow(/DATABASE_URL is invalid/);
    expect(() => parseDatabaseUrl('postgresql://user:pass@localhost/postgres')).toThrow(/port/i);
  });

  it('strips sslmode, ssl, and sslrootcert query params', () => {
    const clean = sanitizeDatabaseUrl('postgresql://user:pass@localhost:5432/db?sslmode=require&ssl=true&sslrootcert=ca.pem&application_name=ispier');
    expect(clean).not.toContain('sslmode=');
    expect(clean).not.toContain('ssl=');
    expect(clean).not.toContain('sslrootcert=');
    expect(clean).toContain('application_name=ispier');
  });
});
