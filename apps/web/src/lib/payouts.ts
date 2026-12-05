import { channelLabel } from './format';

/** The bookings API takes ranges of at most this many days (MAX_RANGE_DAYS in packages/shared). */
const MAX_DAYS = 400;

const shift = (iso: string, days: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

/**
 * The bookings to load for "stays waiting on payout": from the earliest such check-in through today (the range's end
 * is exclusive, so tomorrow). Kept within the API's range limit; anything older is still on the Bookings page.
 */
export function payoutRange(earliest: string, today: string): { from: string; to: string } {
  const oldest = shift(today, -(MAX_DAYS - 2));
  return { from: earliest < oldest ? oldest : earliest, to: shift(today, 1) };
}

/** How the stays waiting on payout are listed. */
export type PayoutSort = 'checkin' | 'property' | 'channel';

export const PAYOUT_SORTS = [
  { key: 'checkin', label: 'Check-in' },
  { key: 'property', label: 'Property' },
  { key: 'channel', label: 'Channel' },
] as const satisfies readonly { key: PayoutSort; label: string }[];

type Sortable = { id: string; propertyId: string; channel: string; checkInDate: string };

/**
 * The stays in the chosen order: by check-in (earliest first), or grouped by property name or by channel (so one
 * channel's payout report can be entered in one go), earliest check-in first within each.
 */
export function sortPayouts<T extends Sortable>(
  items: readonly T[],
  sort: PayoutSort,
  propertyNames: ReadonlyMap<string, string>,
): T[] {
  const byCheckIn = (a: T, b: T) => a.checkInDate.localeCompare(b.checkInDate) || a.id.localeCompare(b.id);
  const key = (b: T) =>
    sort === 'property' ? (propertyNames.get(b.propertyId) ?? '') : sort === 'channel' ? channelLabel(b.channel) : '';
  return [...items].sort((a, b) => key(a).localeCompare(key(b)) || byCheckIn(a, b));
}
