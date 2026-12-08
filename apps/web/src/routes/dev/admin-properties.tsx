import { useState } from 'react';
import { createFileRoute, notFound } from '@tanstack/react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ApiClient } from '@truhost/api-client';
import type { Booking, Plan, Property } from '@truhost/shared';
import { AdminPropertiesPage } from '../../components/properties/admin-properties-page';
import { ApiContext } from '../../lib/api-context';
import { addDays, todayIso } from '../../lib/dates';

/**
 * Dev only: the admin Properties page on a fake API (no sign-in), for review screenshots. Stays are placed around
 * today, so one property is booked tonight and the week ahead has arrivals. `?archived=1` adds an archived property.
 * Deleting works as on the real API: Fixture Loft has no records and can be deleted; the others have bookings and
 * are offered Archive instead.
 */
export const Route = createFileRoute('/dev/admin-properties')({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  validateSearch: (search: Record<string, unknown>) => ({
    archived: Boolean(search.archived) && !['false', '0'].includes(String(search.archived)),
  }),
  component: AdminPropertiesPreview,
});

const SAMPLE_PHOTO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
<rect width="640" height="360" fill="#9fc4dc"/><path d="M0 250 L160 130 L300 240 L420 150 L640 260 V360 H0Z" fill="#3f6b5a"/>
<rect x="250" y="235" width="140" height="80" fill="#e8dcc0"/><path d="M235 240 L320 185 L405 240Z" fill="#b5483c"/>
<rect x="305" y="270" width="30" height="45" fill="#f3e7c4"/><rect x="0" y="310" width="640" height="50" fill="#2f5548"/>
</svg>`;
const SAMPLE_PHOTO = `data:image/svg+xml,${encodeURIComponent(SAMPLE_PHOTO_SVG)}`;

const base = {
  description: null,
  airbnbUrl: null,
  vrboUrl: null,
  bookingComUrl: null,
  addressLine2: null,
  province: 'BC',
  country: 'CA',
  timeZone: 'America/Vancouver',
  checkInTime: '16:00',
  checkOutTime: '11:00',
  provincialRegistrationNumber: null,
  businessLicenceNumber: null,
  archivedAt: null,
  coverPhoto: null,
} as const;

const PROPERTIES: Property[] = [
  {
    ...base,
    id: 'p1',
    name: 'Fixture Cabin',
    addressLine1: '45 Alpine Way',
    city: 'Whistler',
    postalCode: 'V8E 0A1',
    bedrooms: 3,
    bathrooms: 2,
    halfBathrooms: 1,
    maxGuests: 6,
    airbnbUrl: 'https://www.airbnb.ca/rooms/1',
    vrboUrl: 'https://www.vrbo.com/1',
  },
  {
    ...base,
    id: 'p2',
    name: 'Fixture Retreat',
    addressLine1: '12 Example Drive',
    city: 'Chilliwack',
    postalCode: 'V2P 1A1',
    bedrooms: 2,
    bathrooms: 1,
    halfBathrooms: 0,
    maxGuests: 4,
    airbnbUrl: 'https://www.airbnb.ca/rooms/2',
    coverPhoto: { id: 'photo-1', url: SAMPLE_PHOTO, thumbUrl: SAMPLE_PHOTO, expiresAt: '2099-01-01T00:00:00Z' },
  },
  {
    ...base,
    id: 'p3',
    name: 'Fixture Loft',
    addressLine1: '1200 Beach Ave',
    city: 'Vancouver',
    postalCode: 'V6E 1V3',
    bedrooms: 0,
    bathrooms: 1,
    halfBathrooms: 0,
    maxGuests: 2,
  },
];
const ARCHIVED: Property = {
  ...base,
  id: 'p4',
  name: 'Fixture Bungalow',
  addressLine1: '8 Sample Road',
  city: 'Hope',
  postalCode: 'V0X 1L0',
  bedrooms: null,
  bathrooms: null,
  halfBathrooms: null,
  maxGuests: null,
  archivedAt: '2026-09-01T17:00:00Z',
};

const TODAY = todayIso();
const stay = (id: string, propertyId: string, from: number, to: number, kind: Booking['kind'] = 'GUEST'): Booking => ({
  id,
  propertyId,
  source: 'MANUAL',
  channel: kind === 'GUEST' ? 'AIRBNB' : 'DIRECT',
  kind,
  status: 'CONFIRMED',
  checkInDate: addDays(TODAY, from),
  checkOutDate: addDays(TODAY, to),
  nights: to - from,
  ownerGrossCents: null,
  complete: false,
  cancelledAt: null,
});
const BOOKINGS: Booking[] = [stay('b1', 'p1', -2, 3), stay('b2', 'p1', 5, 9), stay('b3', 'p2', 2, 6)];

const PLANS: Plan[] = [
  {
    id: 'plan-1',
    name: 'TruPlan',
    description: null,
    managementFeeBps: 2200,
    inUse: true,
    properties: [
      { id: 'p1', name: 'Fixture Cabin' },
      { id: 'p2', name: 'Fixture Retreat' },
    ],
    archivedAt: null,
  },
];

const FIGURES = [
  { id: 'p1', hasPlan: true, feeRateBps: 2200, occupancyBps: 6129, nightsBooked: 19, grossCents: 412_000 },
  { id: 'p2', hasPlan: true, feeRateBps: 2200, occupancyBps: 3871, nightsBooked: 12, grossCents: 198_500 },
  { id: 'p3', hasPlan: false, feeRateBps: null, occupancyBps: 1290, nightsBooked: 4, grossCents: 0 },
];

type Init = { params?: { path?: { id?: string } } };

function fakeApi(archived: boolean): ApiClient {
  const respond = (data: unknown, status = 200) =>
    Promise.resolve({ data, error: undefined, response: new Response(null, { status }) });
  let properties = archived ? [...PROPERTIES, ARCHIVED] : PROPERTIES;
  return {
    GET: (path: string, init?: Init) => {
      // A fresh list each time, so a change shows.
      if (path === '/v1/properties') return respond({ items: [...properties] });
      if (path === '/v1/properties/{id}/deletion') {
        const bookings = BOOKINGS.filter((b) => b.propertyId === init?.params?.path?.id).length;
        return respond({
          allowed: bookings === 0,
          bookings,
          expenses: 0,
          receipts: 0,
          damageReports: 0,
          statements: 0,
        });
      }
      if (path === '/v1/dashboard') return respond({ today: TODAY, properties: FIGURES });
      if (path === '/v1/bookings') return respond({ items: BOOKINGS });
      if (path === '/v1/plans') return respond({ items: PLANS, nextCursor: null });
      return respond({ items: [] });
    },
    POST: (path: string, init?: Init) => {
      const id = init?.params?.path?.id;
      if (path === '/v1/properties/{id}/archive') {
        properties = properties.map((p) => (p.id === id ? { ...p, archivedAt: new Date().toISOString() } : p));
      }
      return respond(properties.find((p) => p.id === id));
    },
    DELETE: (_path: string, init?: Init) => {
      properties = properties.filter((p) => p.id !== init?.params?.path?.id);
      return respond(undefined, 204);
    },
  } as unknown as ApiClient;
}

function AdminPropertiesPreview() {
  const { archived } = Route.useSearch();
  const [api] = useState(() => fakeApi(archived));
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  return (
    <ApiContext.Provider value={api}>
      <QueryClientProvider client={client}>
        <div className="@container/content min-h-dvh bg-ground px-4 py-6 @2xl/content:px-8 @2xl/content:py-8">
          <div className="mx-auto max-w-[1680px]">
            <AdminPropertiesPage />
          </div>
        </div>
      </QueryClientProvider>
    </ApiContext.Provider>
  );
}
