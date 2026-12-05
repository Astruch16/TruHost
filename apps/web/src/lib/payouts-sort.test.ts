import { describe, expect, it } from 'vitest';
import { sortPayouts } from './payouts';

const NAMES = new Map([
  ['p1', 'Seaside Loft'],
  ['p2', 'Cedar Cabin'],
]);
const stay = (id: string, propertyId: string, channel: string, checkInDate: string) => ({
  id,
  propertyId,
  channel,
  checkInDate,
});
const ITEMS = [
  stay('a', 'p1', 'VRBO', '2026-11-07'),
  stay('b', 'p2', 'AIRBNB', '2026-11-01'),
  stay('c', 'p1', 'AIRBNB', '2026-11-02'),
  stay('d', 'p2', 'BOOKING_COM', '2026-11-13'),
];
const ids = (sort: Parameters<typeof sortPayouts>[1]) => sortPayouts(ITEMS, sort, NAMES).map((s) => s.id);

describe('sortPayouts', () => {
  it('by check-in, earliest first', () => {
    expect(ids('checkin')).toEqual(['b', 'c', 'a', 'd']);
  });

  it('by property name, earliest check-in first within each', () => {
    expect(ids('property')).toEqual(['b', 'd', 'c', 'a']);
  });

  it('by channel, earliest check-in first within each', () => {
    expect(ids('channel')).toEqual(['b', 'c', 'd', 'a']);
  });
});
