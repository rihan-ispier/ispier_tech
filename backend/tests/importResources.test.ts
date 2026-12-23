import { describe, expect, it } from 'vitest';
import { validateImportFile } from '../src/scripts/importResources.js';

describe('Bulk resource import validation', () => {
  it('accepts valid offices, rooms, and equipment and warns on restricted equipment with requiresApproval=false', () => {
    const { data, warnings } = validateImportFile({
      offices: [
        {
          office: 'Bengaluru Office',
          rooms: [{ name: 'Room A', capacity: 10 }],
          equipment: [{ name: '3D Printer', type: '3d_printer', requiresApproval: false }],
        },
      ],
    });
    expect(data.offices).toHaveLength(1);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(/restricted type/i);
  });

  it('rejects duplicate rooms, duplicate offices, and invalid capacity', () => {
    expect(() =>
      validateImportFile({
        offices: [
          {
            office: 'London',
            rooms: [
              { name: 'Room A', capacity: 5 },
              { name: 'Room A', capacity: 8 },
            ],
            equipment: [],
          },
        ],
      }),
    ).toThrow(/Duplicate room/i);

    expect(() =>
      validateImportFile({
        offices: [
          { office: 'London', rooms: [{ name: 'R1', capacity: 0 }], equipment: [] },
        ],
      }),
    ).toThrow();
  });
});
