import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dbTarget } from '../config/env.js';
import { pool } from './pool.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.resolve(__dirname, '../../migrations');

async function main() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN READ ONLY');

    const info = (await client.query(`SELECT current_user AS usr, version() AS ver`)).rows[0];
    const gist = (await client.query(`SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'btree_gist') AS ok`)).rows[0].ok;
    const tablesRes = await client.query(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename`,
    );
    const tables = tablesRes.rows.map((r) => r.tablename as string);

    console.log(`Host: ${dbTarget.host} | Database: ${dbTarget.database}`);
    console.log(`User: ${info.usr} | btree_gist: ${gist}`);
    console.log(`Version: ${String(info.ver).split('\n')[0]}`);
    console.log(`Tables (${tables.length}): ${tables.join(', ')}`);

    const shipFiles = fs.existsSync(migrationsDir)
      ? fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort()
      : [];

    if (tables.includes('schema_migrations')) {
      const appliedRows = (await client.query(`SELECT filename FROM schema_migrations ORDER BY filename`)).rows;
      const applied = appliedRows.map((r) => r.filename as string);
      const pending = shipFiles.filter((f) => !applied.includes(f));
      console.log(`Migrations applied: [${applied.join(', ')}]`);
      console.log(`Migrations pending: [${pending.join(', ')}]`);
    } else {
      console.log('schema_migrations table does not exist — check that DATABASE_URL points at the right database.');
    }

    if (tables.includes('companies')) {
      const c = (await client.query(`SELECT count(*)::int AS n FROM companies`)).rows[0].n;
      console.log(`Companies: ${c}`);
    }
    if (tables.includes('offices')) {
      const o = (await client.query(`SELECT count(*)::int AS n FROM offices`)).rows[0].n;
      console.log(`Offices: ${o}`);
    }
    if (tables.includes('users')) {
      const roles = (await client.query(`SELECT role, count(*)::int AS n FROM users GROUP BY role ORDER BY role`)).rows;
      console.log('Users by role:', roles.map((r) => `${r.role}=${r.n}`).join(', ') || 'none');
      const badHashes = (await client.query(`SELECT count(*)::int AS n FROM users WHERE password_hash !~ '^\\$2[aby]\\$'`)).rows[0].n;
      console.log(`All password_hash values look like bcrypt: ${badHashes === 0}`);
    }

    await client.query('COMMIT');
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((e) => {
  console.error('check:db failed:', e instanceof Error ? e.message : String(e));
  process.exit(1);
});
