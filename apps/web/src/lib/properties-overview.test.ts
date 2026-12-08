import { describe, expect, it } from 'vitest';
import type { Booking } from '@truhost/shared';
import { isBooked, listingNames, matchesSearch, tonightFor, weekAhead } from './properties-overview';

const TODAY = '2026-12-08';
const stay = (over: Partial<Booking>): Booking => ({
  id: 'b',
  propertyId: 'p1',
  source: 'MANUAL',
  channel: 'AIRBNB',
  kind: 'GUEST',
  status: 'CONFIRMED',
  checkInDate: '2026-12-06',
  checkOutDate: '2026-12-11',
  nights: 5,
  ownerGrossCents: null,
  complete: false,
  cancelledAt: null,
  ...over,
});

describe('tonightFor', () => {
  it.each([
    ['a guest staying', stay({}), { state: 'guest', until: '2026-12-11' }],
    ['an owner staying', stay({ kind: 'OWNER_STAY' }), { state: 'owner', until: '2026-12-11' }],
    ['a block', stay({ kind: 'BLOCK' }), { state: 'blocked', until: '2026-12-11' }],
    ['arriving today', stay({ checkInDate: TODAY }), { state: 'guest', until: '2026-12-11' }],
    // The night of check-out is free again.
    ['leaving today', stay({ checkOutDate: TODAY }), { state: 'free', nextCheckIn: null }],
    ['a cancelled stay', stay({ status: 'CANCELLED' }), { state: 'free', nextCheckIn: null }],
    ['another property’s stay', stay({ propertyId: 'p2' }), { state: 'free', nextCheckIn: null }],
  ])('%s', (_name, booking, expected) => {
    expect(tonightFor([booking], 'p1', TODAY)).toEqual(expected);
  });

  it('gives a free property its next check-in, skipping blocks and cancelled stays', () => {
    const bookings = [
      stay({ id: 'late', checkInDate: '2027-01-10', checkOutDate: '2027-01-12' }),
      stay({ id: 'block', kind: 'BLOCK', checkInDate: '2026-12-10', checkOutDate: '2026-12-12' }),
      stay({ id: 'gone', status: 'CANCELLED', checkInDate: '2026-12-12', checkOutDate: '2026-12-14' }),
      stay({ id: 'next', checkInDate: '2026-12-20', checkOutDate: '2026-12-23' }),
    ];
    expect(tonightFor(bookings, 'p1', TODAY)).toEqual({ state: 'free', nextCheckIn: '2026-12-20' });
  });

  it('counts guests and owners as booked, not blocks', () => {
    expect(isBooked({ state: 'guest', until: TODAY })).toBe(true);
    expect(isBooked({ state: 'owner', until: TODAY })).toBe(true);
    expect(isBooked({ state: 'blocked', until: TODAY })).toBe(false);
    expect(isBooked({ state: 'free', nextCheckIn: null })).toBe(false);
  });
});

describe('weekAhead', () => {
  it('lists arrivals and departures in the seven days from today, soonest first', () => {
    const bookings = [
      stay({ id: 'in-house', checkInDate: '2026-12-06', checkOutDate: '2026-12-11' }),
      stay({ id: 'day-7', checkInDate: '2026-12-15', checkOutDate: '2026-12-18' }),
      stay({ id: 'day-6', checkInDate: '2026-12-14', checkOutDate: '2026-12-20' }),
      stay({ id: 'today', propertyId: 'p2', checkInDate: TODAY, checkOutDate: '2026-12-09' }),
      stay({ id: 'block', kind: 'BLOCK', checkInDate: '2026-12-09', checkOutDate: '2026-12-10' }),
      stay({ id: 'cancelled', status: 'CANCELLED', checkInDate: '2026-12-09', checkOutDate: '2026-12-10' }),
      stay({ id: 'archived', propertyId: 'p9', checkInDate: '2026-12-09', checkOutDate: '2026-12-10' }),
    ];
    const week = weekAhead(bookings, new Set(['p1', 'p2']), TODAY);
    expect(week.checkIns.map((b) => b.id)).toEqual(['today', 'day-6']);
    expect(week.checkOuts.map((b) => b.id)).toEqual(['today', 'in-house']);
  });
});

describe('matchesSearch', () => {
  const p = { name: 'Cedar Cabin', addressLine1: '45 Alpine Way', city: 'Whistler' };
  it.each([
    ['', true],
    ['  ', true],
    ['cedar', true],
    ['ALPINE', true],
    [' whist ', true],
    ['vancouver', false],
  ])('%j → %s', (search, expected) => {
    expect(matchesSearch(p, search)).toBe(expected);
  });
});

describe('listingNames', () => {
  it('names the platforms with a link', () => {
    expect(listingNames({ airbnbUrl: 'https://airbnb.ca/rooms/1', vrboUrl: null, bookingComUrl: 'https://x' })).toEqual(
      ['Airbnb', 'Booking.com'],
    );
    expect(listingNames({ airbnbUrl: null, vrboUrl: null, bookingComUrl: null })).toEqual([]);
  });
});
