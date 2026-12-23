import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { z } from 'zod';

const RESTRICTED_TYPES = new Set(['3d_printer', 'cleanroom']);

const roomInput = z.object({
  name: z.string().trim().min(1).max(200),
  capacity: z.number().int().min(1).max(10000),
  description: z.string().max(1000).optional(),
});

const equipmentInput = z.object({
  name: z.string().trim().min(1).max(200),
  type: z.string().regex(/^[a-z0-9_]{2,40}$/, 'Invalid equipment type'),
  requiresApproval: z.boolean().optional(),
  description: z.string().max(1000).optional(),
});

const officeBlock = z.object({
  office: z.string().trim().min(1).max(200),
  timezone: z.string().trim().min(1).max(64).optional(),
  city: z.string().trim().min(1).max(200).optional(),
  rooms: z.array(roomInput).default([]),
  equipment: z.array(equipmentInput).default([]),
});

export const importFileSchema = z.object({
  offices: z.array(officeBlock).min(1),
});

export type ImportFile = z.infer<typeof importFileSchema>;

export function validateImportFile(raw: unknown): { data: ImportFile; warnings: string[] } {
  const data = importFileSchema.parse(raw);
  const warnings: string[] = [];
  const seenOffices = new Set<string>();

  for (const o of data.offices) {
    if (seenOffices.has(o.office)) throw new Error(`Duplicate office "${o.office}" in file`);
    seenOffices.add(o.office);

    const seenRooms = new Set<string>();
    for (const r of o.rooms) {
      if (seenRooms.has(r.name)) throw new Error(`Duplicate room "${r.name}" in office "${o.office}"`);
      seenRooms.add(r.name);
    }

    const seenEq = new Set<string>();
    for (const eq of o.equipment) {
      if (seenEq.has(eq.name)) throw new Error(`Duplicate equipment "${eq.name}" in office "${o.office}"`);
      seenEq.add(eq.name);
      if (RESTRICTED_TYPES.has(eq.type) && eq.requiresApproval === false) {
        warnings.push(`${o.office} / ${eq.name} (${eq.type}): restricted type always requires approval; server will enforce.`);
      }
    }
  }
  return { data, warnings };
}

async function promptHidden(question: string): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (ans) => {
      rl.close();
      resolve(ans);
    });
  });
}

async function apiFetch(baseUrl: string, pathStr: string, init: RequestInit = {}, attempt = 1): Promise<Response> {
  const res = await fetch(`${baseUrl}${pathStr}`, init);
  if ((res.status === 429 || res.status >= 500) && attempt < 4) {
    await new Promise((r) => setTimeout(r, 300 * attempt));
    return apiFetch(baseUrl, pathStr, init, attempt + 1);
  }
  return res;
}

export async function runImport(opts: {
  filePath: string;
  apply: boolean;
  createOffices: boolean;
  apiUrl: string;
  email: string;
  password: string;
}) {
  const rawJson = JSON.parse(fs.readFileSync(path.resolve(opts.filePath), 'utf8'));
  const { data, warnings } = validateImportFile(rawJson);
  for (const w of warnings) console.warn('WARN:', w);

  const loginRes = await apiFetch(opts.apiUrl, '/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: opts.email, password: opts.password }),
  });
  if (!loginRes.ok) throw new Error(`Login failed (${loginRes.status})`);
  const { accessToken } = (await loginRes.json()) as { accessToken: string };
  const authHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` };

  const offRes = await apiFetch(opts.apiUrl, '/offices?includeInactive=true', { headers: authHeaders });
  if (!offRes.ok) throw new Error(`Failed to fetch offices (${offRes.status})`);
  const offices = ((await offRes.json()) as { items: Array<{ id: string; name: string }> }).items;
  const officeMap = new Map(offices.map((o) => [o.name, o.id]));

  let created = 0;
  let skipped = 0;
  let failed = 0;

  for (const block of data.offices) {
    let officeId = officeMap.get(block.office);
    if (!officeId) {
      if (opts.createOffices && block.timezone) {
        if (!opts.apply) {
          console.log(`[DRY RUN] Would create office: ${block.office} (${block.timezone})`);
          created += 1 + block.rooms.length + block.equipment.length;
          continue;
        }
        const coRes = await apiFetch(opts.apiUrl, '/offices', {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({ name: block.office, city: block.city ?? block.office, timezone: block.timezone }),
        });
        if (coRes.status === 401 || coRes.status === 403) throw new Error(`Unauthorized (${coRes.status})`);
        if (!coRes.ok) {
          console.error(`FAIL office ${block.office}: ${coRes.status}`);
          failed += 1 + block.rooms.length + block.equipment.length;
          continue;
        }
        const createdOffice = (await coRes.json()) as { id: string };
        officeId = createdOffice.id;
        officeMap.set(block.office, officeId);
        created += 1;
      } else {
        console.warn(`SKIP office "${block.office}" (not found)`);
        skipped += block.rooms.length + block.equipment.length;
        continue;
      }
    }

    const rRes = await apiFetch(opts.apiUrl, `/rooms?officeId=${officeId}&includeInactive=true`, { headers: authHeaders });
    const existingRooms = new Set((((await rRes.json()) as { items: Array<{ name: string }> }).items ?? []).map((r) => r.name));

    for (const r of block.rooms) {
      if (existingRooms.has(r.name)) {
        console.log(`SKIP room "${r.name}" in ${block.office} (already exists)`);
        skipped += 1;
        continue;
      }
      if (!opts.apply) {
        console.log(`[DRY RUN] Would create room "${r.name}" (${r.capacity} seats) in ${block.office}`);
        created += 1;
        continue;
      }
      const res = await apiFetch(opts.apiUrl, '/rooms', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ officeId, name: r.name, capacity: r.capacity, description: r.description }),
      });
      if (res.status === 401 || res.status === 403) throw new Error(`Unauthorized (${res.status})`);
      if (res.ok) created += 1;
      else {
        console.error(`FAIL room "${r.name}": ${res.status}`);
        failed += 1;
      }
    }

    const eRes = await apiFetch(opts.apiUrl, `/equipment?officeId=${officeId}&includeInactive=true`, { headers: authHeaders });
    const existingEq = new Set((((await eRes.json()) as { items: Array<{ name: string }> }).items ?? []).map((e) => e.name));

    for (const eq of block.equipment) {
      if (existingEq.has(eq.name)) {
        console.log(`SKIP equipment "${eq.name}" in ${block.office} (already exists)`);
        skipped += 1;
        continue;
      }
      const reqApproval = RESTRICTED_TYPES.has(eq.type) ? true : Boolean(eq.requiresApproval);
      if (!opts.apply) {
        console.log(`[DRY RUN] Would create equipment "${eq.name}" (${eq.type}) in ${block.office}`);
        created += 1;
        continue;
      }
      const res = await apiFetch(opts.apiUrl, '/equipment', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ officeId, name: eq.name, type: eq.type, requiresApproval: reqApproval, description: eq.description }),
      });
      if (res.status === 401 || res.status === 403) throw new Error(`Unauthorized (${res.status})`);
      if (res.ok) created += 1;
      else {
        console.error(`FAIL equipment "${eq.name}": ${res.status}`);
        failed += 1;
      }
    }
  }

  console.log(`Summary: created ${created}, skipped ${skipped}, failed ${failed}`);
  return { created, skipped, failed };
}

async function main() {
  const args = process.argv.slice(2);
  const fileIdx = args.indexOf('--file');
  const filePath = fileIdx >= 0 ? args[fileIdx + 1] : 'data/resources.json';
  if (!filePath) throw new Error('Missing --file path');
  const apply = args.includes('--apply');
  const createOffices = args.includes('--create-offices');
  const apiUrl = (process.env.API_URL ?? 'http://localhost:4000/api/v1').replace(/\/+$/, '');
  const email = process.env.ADMIN_EMAIL ?? (await promptHidden('Admin email: '));
  const password = process.env.ADMIN_PASSWORD ?? (await promptHidden('Admin password: '));

  const res = await runImport({ filePath, apply, createOffices, apiUrl, email, password });
  if (res.failed > 0) process.exit(1);
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('importResources.ts')) {
  main().catch((e) => {
    console.error('Import failed:', e instanceof Error ? e.message : String(e));
    process.exit(1);
  });
}
