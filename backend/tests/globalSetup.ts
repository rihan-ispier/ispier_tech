import pg from 'pg';
import { migrate } from '../src/db/migrate.js';

/** Creates a brand-new PostgreSQL database for every test run and applies the real migrations to it. */
export default async function setup() {
  const testUrl = process.env.TEST_DATABASE_URL ?? 'postgres://app:app@localhost:5432/booking_test';
  const adminUrl = process.env.TEST_ADMIN_DATABASE_URL ?? 'postgres://app:app@localhost:5432/postgres';
  const dbName = new URL(testUrl).pathname.slice(1);
  if (!/^[a-z0-9_]+$/.test(dbName) || !dbName.includes('test')) throw new Error(`Refusing to reset database "${dbName}": name must contain "test"`);

  const admin = new pg.Client({ connectionString: adminUrl });
  await admin.connect();
  await admin.query(`DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`);
  await admin.query(`CREATE DATABASE ${dbName}`);
  await admin.end();
  await migrate(testUrl);
}
