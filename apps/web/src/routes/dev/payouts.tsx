import { useState } from 'react';
import { createFileRoute, notFound } from '@tanstack/react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ApiClient } from '@truhost/api-client';
import type { Booking } from '@truhost/shared';
import { PayoutsDialog } from '../../components/dashboard/payouts-dialog';
import { ApiContext } from '../../lib/api-context';

/**
 * Dev only: "Stays waiting on payout" on a fake API (no sign-in), for review screenshots. `?many=1` spreads the stays
 * over 14 properties, past the colour palette, to show the generated colours.
 */
export const Route = createFileRoute('/dev/payouts')({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  validateSearch: (s: Record<string, unknown>) => ({
    many: Boolean(s.many) && !['0', 'false'].includes(String(s.many)),
  }),
  component: PayoutsPreview,
});

/** Time-ordered ids (like the API's UUIDv7s), so the colours follow this order. */
const NAMES = [
  'Cedar Cabin',
  'Petersburg Retreat',
  'Seaside Loft',
  'Harbour View',
  'Alpine Chalet',
  'Lakeside Cottage',
  'Forest Hideaway',
  'River Bend',
  'Summit Suite',
  'Orchard House',
  'Tidewater Flat',
  'Meadow Barn',
  'Granite Point',
  'Willow Studio',
];
const PROPERTIES = NAMES.map((name, i) => ({ id: `0190-${String(i).padStart(2, '0')}`, name }));
const CHANNELS = ['AIRBNB', 'VRBO', 'BOOKING_COM', 'DIRECT'] as const;

const stay = (i: number, propertyIndex: number, day: number, nights: number): Booking => ({
  id: `s${i}`,
  propertyId: PROPERTIES[propertyIndex]!.id,
  source: 'MANUAL',
  channel: CHANNELS[i % CHANNELS.length]!,
  kind: 'GUEST',
  status: 'CONFIRMED',
  checkInDate: `2026-11-${String(day).padStart(2, '0')}`,
  checkOutDate: `2026-11-${String(day + nights).padStart(2, '0')}`,
  nights,
  ownerGrossCents: null,
  complete: false,
  cancelledAt: null,
  payoutCents: null,
  guestCleaningFeeCents: null,
  version: 0,
});

function PayoutsPreview() {
  const { many } = Route.useSearch();
  const properties = many ? PROPERTIES : PROPERTIES.slice(0, 3);
  const [api] = useState(() => {
    const items = many
      ? PROPERTIES.map((_, i) => stay(i, i, 1 + i, 2))
      : [stay(0, 0, 1, 3), stay(1, 2, 2, 3), stay(2, 2, 7, 5), stay(3, 0, 13, 6), stay(4, 1, 15, 3), stay(5, 2, 21, 5)];
    return {
      GET: () => Promise.resolve({ data: { items }, error: undefined, response: new Response(null) }),
    } as unknown as ApiClient;
  });
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  return (
    <ApiContext.Provider value={api}>
      <QueryClientProvider client={client}>
        <div className="min-h-dvh bg-ground" />
        <PayoutsDialog
          open
          onOpenChange={() => undefined}
          earliest="2026-11-01"
          today="2026-11-30"
          propertyId={null}
          properties={properties}
        />
      </QueryClientProvider>
    </ApiContext.Provider>
  );
}
