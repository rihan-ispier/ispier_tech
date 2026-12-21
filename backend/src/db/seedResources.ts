import { pool, query, withTx } from './pool.js';

interface OfficeSeed {
  name: string;
  city: string;
  country: string;
  timezone: string;
  currency: string;
  rooms: Array<{ name: string; capacity: number; description?: string }>;
  equipment: Array<{ name: string; type: string; totalQuantity: number; requiresApproval?: boolean }>;
}

const OFFICES: OfficeSeed[] = [
  {
    name: 'Bengaluru Office',
    city: 'Bengaluru',
    country: 'India',
    timezone: 'Asia/Kolkata',
    currency: 'INR',
    rooms: [
      { name: 'Conference Room A', capacity: 12 },
      { name: 'Conference Room B', capacity: 8 },
      { name: 'Executive Meeting Room', capacity: 6 },
      { name: 'Training Room', capacity: 25 },
      { name: 'Small Meeting Room', capacity: 4 },
      { name: 'Interview Room', capacity: 3 },
    ],
    equipment: [
      { name: 'Projector', type: 'projector', totalQuantity: 3 },
      { name: 'Laptop', type: 'laptop', totalQuantity: 10 },
      { name: 'Wireless Microphone', type: 'microphone', totalQuantity: 5 },
      { name: 'Conference Speaker', type: 'speaker', totalQuantity: 4 },
      { name: 'Webcam', type: 'camera', totalQuantity: 5 },
      { name: '3D Printer', type: '3d_printer', totalQuantity: 2, requiresApproval: true },
      { name: 'Cleanroom Access', type: 'cleanroom', totalQuantity: 1, requiresApproval: true },
      { name: 'Portable Display', type: 'display', totalQuantity: 3 },
    ],
  },
  {
    name: 'London Office',
    city: 'London',
    country: 'United Kingdom',
    timezone: 'Europe/London',
    currency: 'GBP',
    rooms: [
      { name: 'London Conference Room A', capacity: 15 },
      { name: 'London Conference Room B', capacity: 10 },
      { name: 'Executive Boardroom', capacity: 20 },
      { name: 'Training Room', capacity: 30 },
      { name: 'Interview Room', capacity: 4 },
      { name: 'Collaboration Room', capacity: 8 },
    ],
    equipment: [
      { name: 'Projector', type: 'projector', totalQuantity: 3 },
      { name: 'Laptop', type: 'laptop', totalQuantity: 12 },
      { name: 'Wireless Microphone', type: 'microphone', totalQuantity: 4 },
      { name: 'Conference Speaker', type: 'speaker', totalQuantity: 4 },
      { name: 'Webcam', type: 'camera', totalQuantity: 6 },
      { name: '3D Printer', type: '3d_printer', totalQuantity: 1, requiresApproval: true },
      { name: 'Cleanroom Access', type: 'cleanroom', totalQuantity: 1, requiresApproval: true },
      { name: 'Portable Display', type: 'display', totalQuantity: 4 },
    ],
  },
  {
    name: 'New York Office',
    city: 'New York',
    country: 'United States',
    timezone: 'America/New_York',
    currency: 'USD',
    rooms: [
      { name: 'New York Conference Room A', capacity: 15 },
      { name: 'New York Conference Room B', capacity: 10 },
      { name: 'Executive Boardroom', capacity: 20 },
      { name: 'Training Room', capacity: 35 },
      { name: 'Interview Room', capacity: 4 },
      { name: 'Collaboration Room', capacity: 8 },
    ],
    equipment: [
      { name: 'Projector', type: 'projector', totalQuantity: 4 },
      { name: 'Laptop', type: 'laptop', totalQuantity: 15 },
      { name: 'Wireless Microphone', type: 'microphone', totalQuantity: 5 },
      { name: 'Conference Speaker', type: 'speaker', totalQuantity: 5 },
      { name: 'Webcam', type: 'camera', totalQuantity: 8 },
      { name: '3D Printer', type: '3d_printer', totalQuantity: 2, requiresApproval: true },
      { name: 'Cleanroom Access', type: 'cleanroom', totalQuantity: 1, requiresApproval: true },
      { name: 'Portable Display', type: 'display', totalQuantity: 5 },
    ],
  },
];

export async function seedResourcesForCompany(companyId: string) {
  await withTx(async (c) => {
    for (const o of OFFICES) {
      const officeRes = await query(
        `INSERT INTO offices (company_id, name, city, country, timezone, currency)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (company_id, name) DO UPDATE
           SET city = EXCLUDED.city,
               country = EXCLUDED.country,
               timezone = EXCLUDED.timezone,
               currency = EXCLUDED.currency
         RETURNING id`,
        [companyId, o.name, o.city, o.country, o.timezone, o.currency],
        c,
      );
      const officeId = officeRes.rows[0].id as string;

      for (const r of o.rooms) {
        await query(
          `INSERT INTO rooms (company_id, office_id, name, capacity, description, status, is_active)
           VALUES ($1, $2, $3, $4, $5, 'available', true)
           ON CONFLICT (office_id, name) DO UPDATE
             SET capacity = EXCLUDED.capacity`,
          [companyId, officeId, r.name, r.capacity, r.description ?? null],
          c,
        );
      }

      for (const eq of o.equipment) {
        const requires = Boolean(eq.requiresApproval);
        await query(
          `INSERT INTO equipment (company_id, office_id, name, type, requires_approval, total_quantity, status, is_active)
           VALUES ($1, $2, $3, $4, $5, $6, 'available', true)
           ON CONFLICT (office_id, name) DO UPDATE
             SET type = EXCLUDED.type,
                 requires_approval = EXCLUDED.requires_approval,
                 total_quantity = EXCLUDED.total_quantity`,
          [companyId, officeId, eq.name, eq.type, requires, eq.totalQuantity],
          c,
        );
      }
    }
  });
}

async function main() {
  const companies = (await query(`SELECT id, name FROM companies ORDER BY created_at`)).rows;
  if (!companies.length) {
    console.log('No companies found in database. Create a company/user first, then run seed:resources.');
    return;
  }
  for (const co of companies) {
    await seedResourcesForCompany(co.id);
    console.log(`Seeded 3 offices, 18 rooms, and 24 equipment items for company "${co.name}" (${co.id}).`);
  }
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('seedResources.ts')) {
  main()
    .then(() => pool.end())
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
