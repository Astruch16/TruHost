import { describe, expect, it } from 'vitest';
import { sortDamage } from './damage';

const TODAY = '2026-10-06';
const r = (
  id: string,
  discoveredOn: string,
  severity: 'MINOR' | 'MODERATE' | 'SEVERE',
  claimDeadline: string | null,
  property: string,
  status: 'SUBMITTED' | 'CLAIM_FILED' = 'SUBMITTED',
) => ({ id, discoveredOn, severity, claimDeadline, status, property: { name: property } });

const ITEMS = [
  r('a', '2026-10-01', 'MINOR', '2026-10-15', 'Cedar'),
  r('b', '2026-10-05', 'SEVERE', '2026-10-08', 'Alder'),
  r('c', '2026-10-03', 'MODERATE', null, 'Birch'),
  r('d', '2026-09-20', 'SEVERE', '2026-10-01', 'Alder'), // claim window closed
  r('e', '2026-10-04', 'MODERATE', '2026-10-07', 'Cedar', 'CLAIM_FILED'), // claimed: no window to race
];
const ids = (sort: Parameters<typeof sortDamage>[1]) => sortDamage(ITEMS, sort, TODAY).map((x) => x.id);

describe('sortDamage', () => {
  it('newest found first', () => {
    expect(ids('newest')).toEqual(['b', 'e', 'c', 'a', 'd']);
  });

  it('claim deadline: open windows soonest first, then the rest newest first', () => {
    expect(ids('deadline')).toEqual(['b', 'a', 'e', 'c', 'd']);
  });

  it('severity: most severe first, newest first within each', () => {
    expect(ids('severity')).toEqual(['b', 'd', 'e', 'c', 'a']);
  });

  it('property: by name, newest first within each', () => {
    expect(ids('property')).toEqual(['b', 'd', 'c', 'e', 'a']);
  });

  it('leaves the list it was given alone', () => {
    const before = ITEMS.map((x) => x.id);
    sortDamage(ITEMS, 'severity', TODAY);
    expect(ITEMS.map((x) => x.id)).toEqual(before);
  });
});
