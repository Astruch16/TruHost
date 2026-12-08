import type { Booking, Property } from '@truhost/shared';
import { addDays } from './dates';
import { channelLabel } from './format';

/** What the Properties page is narrowed to. */
export type PropertiesFilter = 'active' | 'booked' | 'free' | 'archived';

/**
 * A property tonight: someone staying (a guest or the owner) or blocked, until the day they leave; or free, with the
 * next check-in when one is booked.
 */
export type Tonight =
  { state: 'guest' | 'owner' | 'blocked'; until: string } | { state: 'free'; nextCheckIn: string | null };

const STATE = { GUEST: 'guest', OWNER_STAY: 'owner', BLOCK: 'blocked' } as const;
const confirmed = (b: Booking) => b.status === 'CONFIRMED';
const isStay = (b: Booking) => b.kind !== 'BLOCK';

/** Where one property stands tonight, from its confirmed bookings. `today` is the local date. */
export function tonightFor(bookings: readonly Booking[], propertyId: string, today: string): Tonight {
  const own = bookings.filter((b) => b.propertyId === propertyId && confirmed(b));
  const now = own.find((b) => b.checkInDate <= today && today < b.checkOutDate);
  if (now) return { state: STATE[now.kind], until: now.checkOutDate };
  const next = own
    .filter((b) => isStay(b) && b.checkInDate > today)
    .sort((a, b) => a.checkInDate.localeCompare(b.checkInDate))[0];
  return { state: 'free', nextCheckIn: next?.checkInDate ?? null };
}

export const isBooked = (t: Tonight) => t.state === 'guest' || t.state === 'owner';

/**
 * Stays (guests and owners, not blocks) arriving and leaving in the seven days from `today`, soonest first, at the
 * given properties.
 */
export function weekAhead(bookings: readonly Booking[], propertyIds: ReadonlySet<string>, today: string) {
  const end = addDays(today, 7);
  const stays = bookings.filter((b) => confirmed(b) && isStay(b) && propertyIds.has(b.propertyId));
  const within = (date: string) => date >= today && date < end;
  return {
    checkIns: stays.filter((b) => within(b.checkInDate)).sort((a, b) => a.checkInDate.localeCompare(b.checkInDate)),
    checkOuts: stays.filter((b) => within(b.checkOutDate)).sort((a, b) => a.checkOutDate.localeCompare(b.checkOutDate)),
  };
}

/** Whether a property's name, street address or city contains what was typed (case and extra spaces ignored). */
export function matchesSearch(p: Pick<Property, 'name' | 'addressLine1' | 'city'>, search: string): boolean {
  const q = search.trim().toLowerCase();
  if (!q) return true;
  return [p.name, p.addressLine1, p.city].some((text) => text.toLowerCase().includes(q));
}

/** The platforms a property has a listing link for: "Airbnb", "Vrbo", "Booking.com". */
export function listingNames(p: Pick<Property, 'airbnbUrl' | 'vrboUrl' | 'bookingComUrl'>): string[] {
  return [
    p.airbnbUrl ? channelLabel('AIRBNB') : null,
    p.vrboUrl ? channelLabel('VRBO') : null,
    p.bookingComUrl ? channelLabel('BOOKING_COM') : null,
  ].filter((name): name is string => name !== null);
}
