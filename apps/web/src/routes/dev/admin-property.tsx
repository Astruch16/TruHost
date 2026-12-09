import { useState } from 'react';
import { createFileRoute, notFound } from '@tanstack/react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ApiClient } from '@truhost/api-client';
import type { Property } from '@truhost/shared';
import { AdminPropertySections } from '../../components/properties/admin-property-sections';
import { ApiContext } from '../../lib/api-context';
import { DEV_DAMAGE } from '../../lib/dev-damage-fixtures';

/** Dev only: the admin property page below its header, on a fake API (`?empty=1`: no plan, people or supplies). */
export const Route = createFileRoute('/dev/admin-property')({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  validateSearch: (s: Record<string, unknown>) => ({ empty: s.empty === 1 || s.empty === '1' ? 1 : undefined }),
  component: Preview,
});

const PROPERTY: Property = {
  id: 'p1',
  name: 'Fixture Suite',
  description: 'Ground-floor suite with a private patio, five minutes from the lake.',
  bedrooms: 2,
  bathrooms: 1,
  halfBathrooms: 1,
  maxGuests: 4,
  airbnbUrl: 'https://www.airbnb.ca/rooms/0000000',
  vrboUrl: null,
  bookingComUrl: null,
  addressLine1: '1 Sample St',
  addressLine2: null,
  city: 'Kelowna',
  province: 'BC',
  postalCode: 'V1Y 1A1',
  country: 'CA',
  timeZone: 'America/Vancouver',
  checkInTime: '16:00',
  checkOutTime: '11:00',
  provincialRegistrationNumber: 'H000000000',
  businessLicenceNumber: null,
  ownerName: 'Pat Example',
  standardCleaningFeeCents: 9_500,
  defaultCleanerPayCents: 7_000,
  defaultCleanerId: 'u2',
  archivedAt: null,
  coverPhoto: null,
};

const person = (id: string, firstName: string, lastName: string) => ({
  id,
  email: `${firstName.toLowerCase()}@example.com`,
  firstName,
  lastName,
  phone: null,
  staffRole: null,
  status: 'ACTIVE',
  createdAt: '2026-01-01T00:00:00.000Z',
});
const PEOPLE = [person('u1', 'Olive', 'Owner'), person('u2', 'Casey', 'Clean'), person('u3', 'Dana', 'Dust')];

function fakeApi(empty: boolean): ApiClient {
  const respond = (data: unknown) =>
    Promise.resolve({ data, error: undefined, response: new Response(null, { status: 200 }) });
  const truPlan = { id: 'tru', name: 'TruPlan', managementFeeBps: 2200 };
  const lite = { id: 'lite', name: 'TruPlan Lite', managementFeeBps: 1500 };
  const member = (id: string, role: 'OWNER' | 'CLEANER', u: (typeof PEOPLE)[number]) => ({
    id,
    role,
    propertyId: 'p1',
    user: { id: u.id, email: u.email, firstName: u.firstName, lastName: u.lastName },
    createdAt: '2026-01-01T00:00:00.000Z',
    revokedAt: null,
  });
  const supplies = (
    [
      ['Toilet paper', 'BATHROOM', 50],
      ['Hand soap', 'BATHROOM', 75],
      ['Shampoo', 'BATHROOM', 25],
      ['Body wash', 'BATHROOM', null],
      ['Paper towels', 'KITCHEN', 50],
      ['Coffee pods', 'KITCHEN', 0],
      ['Dish soap', 'KITCHEN', 100],
      ['Laundry detergent', 'LAUNDRY', 25],
      ['Dryer sheets', 'LAUNDRY', 75],
      ['Cleaning spray', 'CLEANING', 50],
    ] as const
  ).map(([name, category, levelPct], position) => ({
    id: `s${position}`,
    propertyId: 'p1',
    name,
    category,
    thresholdPct: 25,
    position,
    levelPct,
    state: levelPct === null ? 'UNKNOWN' : levelPct === 0 ? 'OUT' : levelPct <= 25 ? 'LOW' : 'OK',
    lastCheckedAt: levelPct === null ? null : '2026-12-07T16:00:00.000Z',
    archivedAt: null,
  }));
  const data: Record<string, unknown> = {
    '/v1/properties': { items: [PROPERTY] },
    '/v1/plans': { items: [truPlan, lite].map((p) => ({ ...p, archivedAt: null })) },
    '/v1/properties/{id}/plan': empty
      ? { current: null, history: [] }
      : {
          current: { id: 'pp2', plan: truPlan, effectiveFrom: '2026-07-01', effectiveTo: null },
          history: [
            { id: 'pp2', plan: truPlan, effectiveFrom: '2026-07-01', effectiveTo: null },
            { id: 'pp1', plan: lite, effectiveFrom: '2026-01-01', effectiveTo: '2026-07-01' },
          ],
        },
    '/v1/properties/{id}/memberships': {
      items: empty
        ? []
        : [member('m1', 'OWNER', PEOPLE[0]!), member('m2', 'CLEANER', PEOPLE[1]!), member('m3', 'CLEANER', PEOPLE[2]!)],
    },
    '/v1/users': { items: PEOPLE },
    '/v1/properties/{id}/supplies': { items: empty ? [] : supplies },
    '/v1/properties/{id}/damage-reports': {
      items: DEV_DAMAGE.filter((r) => r.property.id === 'p1').map((r) => ({ ...r, photos: undefined })),
    },
    '/v1/properties/{id}/rooms': {
      items: (
        [
          ['ENTRY', 'Entry'],
          ['LIVING', 'Living room'],
          ['KITCHEN', 'Kitchen'],
          ['BEDROOM', 'Bedroom 1'],
          ['BEDROOM', 'Bedroom 2'],
          ['BATHROOM', 'Bathroom'],
          ['HALF_BATH', 'Half bath'],
        ] as const
      ).map(([type, displayName], i) => ({
        id: `r${i}`,
        propertyId: 'p1',
        type,
        label: null,
        number: 1,
        displayName,
        position: i,
        archivedAt: null,
      })),
      nextCursor: null,
    },
  };
  return {
    GET: (path: string) => respond(data[path] ?? { items: [] }),
    POST: () => respond({}),
    PATCH: () => respond({}),
  } as unknown as ApiClient;
}

function Preview() {
  const empty = Boolean(Route.useSearch().empty);
  const [api] = useState(() => fakeApi(empty));
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } }),
  );
  return (
    <ApiContext.Provider value={api}>
      <QueryClientProvider client={client}>
        <div className="@container/content min-h-dvh bg-ground px-4 py-6 @2xl/content:px-8">
          <div className="mx-auto max-w-[1680px]">
            <AdminPropertySections property={PROPERTY} sceneIndex={0} onEdit={() => undefined} />
          </div>
        </div>
      </QueryClientProvider>
    </ApiContext.Provider>
  );
}
