import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import type { ApiClient } from '@truhost/api-client';
import type { Booking, Property } from '@truhost/shared';
import { ApiContext } from '../../lib/api-context';
import { addDays, todayIso } from '../../lib/dates';
import { shortDate } from '../../lib/months';
import { AdminPropertiesPage } from './admin-properties-page';

const ok = (data: unknown) => Promise.resolve({ data, response: new Response(null, { status: 200 }) });
const TODAY = todayIso();

const property = (over: Partial<Property>): Property => ({
  id: 'p1',
  name: 'Cedar Cabin',
  description: null,
  bedrooms: 3,
  bathrooms: 2,
  halfBathrooms: 1,
  maxGuests: 6,
  airbnbUrl: 'https://www.airbnb.ca/rooms/1',
  vrboUrl: null,
  bookingComUrl: null,
  addressLine1: '45 Alpine Way',
  addressLine2: null,
  city: 'Whistler',
  province: 'BC',
  postalCode: 'V8E 0A1',
  country: 'CA',
  timeZone: 'America/Vancouver',
  checkInTime: '16:00',
  checkOutTime: '11:00',
  provincialRegistrationNumber: null,
  businessLicenceNumber: null,
  archivedAt: null,
  coverPhoto: null,
  ...over,
});
const PROPERTIES = [
  property({}),
  property({
    id: 'p2',
    name: 'Seaside Loft',
    addressLine1: '1200 Beach Ave',
    city: 'Vancouver',
    bedrooms: 0,
    bathrooms: 1,
    halfBathrooms: 0,
    maxGuests: 2,
    airbnbUrl: null,
  }),
  property({ id: 'p3', name: 'Old Bungalow', city: 'Hope', archivedAt: '2026-09-01T17:00:00Z' }),
];
const stay = (id: string, propertyId: string, from: number, to: number): Booking => ({
  id,
  propertyId,
  source: 'MANUAL',
  channel: 'AIRBNB',
  kind: 'GUEST',
  status: 'CONFIRMED',
  checkInDate: addDays(TODAY, from),
  checkOutDate: addDays(TODAY, to),
  nights: to - from,
  ownerGrossCents: null,
  complete: false,
  cancelledAt: null,
});
// Cedar Cabin has a guest until the day after tomorrow; Seaside Loft's next guest arrives in four days.
const BOOKINGS = [stay('b1', 'p1', -1, 2), stay('b2', 'p2', 4, 6)];

const NO_RECORDS = { allowed: true, bookings: 0, expenses: 0, receipts: 0, damageReports: 0, statements: 0 };

function renderPage() {
  let properties = PROPERTIES;
  const GET = vi.fn((path: string, init?: { params?: { path?: { id?: string } } }) => {
    // A fresh list each time, as the API gives.
    if (path === '/v1/properties') return ok({ items: [...properties] });
    if (path === '/v1/properties/{id}/deletion') {
      // Cedar Cabin has a booking; the others have no records.
      return ok(init?.params?.path?.id === 'p1' ? { ...NO_RECORDS, allowed: false, bookings: 1 } : NO_RECORDS);
    }
    if (path === '/v1/bookings') return ok({ items: BOOKINGS });
    if (path === '/v1/plans') {
      return ok({ items: [{ id: 'plan-1', name: 'TruPlan', properties: [{ id: 'p1', name: 'Cedar Cabin' }] }] });
    }
    if (path === '/v1/dashboard') {
      return ok({
        today: TODAY,
        properties: [
          { id: 'p1', hasPlan: true, feeRateBps: 2200, occupancyBps: 6100, nightsBooked: 19, grossCents: 412_000 },
          { id: 'p2', hasPlan: false, feeRateBps: null, occupancyBps: 1300, nightsBooked: 4, grossCents: 0 },
        ],
      });
    }
    return ok({ items: [] });
  });
  const DELETE = vi.fn((_path: string, init: { params: { path: { id: string } } }) => {
    properties = properties.filter((p) => p.id !== init.params.path.id);
    return ok(undefined);
  });
  const POST = vi.fn((_path: string, init: { params: { path: { id: string } } }) => {
    properties = properties.map((p) =>
      p.id === init.params.path.id ? { ...p, archivedAt: '2026-12-08T20:00:00Z' } : p,
    );
    return ok(properties.find((p) => p.id === init.params.path.id));
  });
  const root = createRootRoute();
  const page = createRoute({ getParentRoute: () => root, path: '/', component: AdminPropertiesPage });
  const router = createRouter({ routeTree: root.addChildren([page]), history: createMemoryHistory() });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <ApiContext.Provider value={{ GET, POST, DELETE } as unknown as ApiClient}>
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ApiContext.Provider>,
  );
  return { GET, POST, DELETE };
}

const names = () =>
  within(screen.getByRole('list', { name: 'Properties' }))
    .getAllByRole('link')
    .map((card) => within(card).getAllByRole('paragraph')[0]!.textContent);
const tile = (label: string) => screen.getByRole('heading', { level: 3, name: label }).closest('section')!;

describe('the admin Properties page', () => {
  it('sums up tonight and the week ahead, and says more about each property', async () => {
    const { GET } = renderPage();
    expect(await screen.findByText('Guest staying until ' + shortDate(addDays(TODAY, 2)))).toBeInTheDocument();
    // Archived properties are fetched too, for the filter; they aren't shown until asked for.
    expect(GET).toHaveBeenCalledWith('/v1/properties', { params: { query: { includeArchived: 'true' } } });
    expect(names()).toEqual(['Cedar Cabin', 'Seaside Loft']);

    expect(tile('Properties').textContent).toContain('In 2 cities · 1 archived');
    expect(tile('Booked Tonight').textContent).toContain('1 of 2');
    expect(tile('Booked Tonight').textContent).toContain('1 free tonight');
    expect(tile('Check-Ins (Next 7 Days)').textContent).toContain(
      `1Next: Seaside Loft, ${shortDate(addDays(TODAY, 4))}`,
    );
    expect(tile('Checkouts (Next 7 Days)').textContent).toContain(
      `2Next: Cedar Cabin, ${shortDate(addDays(TODAY, 2))}`,
    );

    const cabin = screen.getByRole('link', { name: /Cedar Cabin/ });
    expect(within(cabin).getByText('3 Bedrooms')).toBeInTheDocument();
    expect(within(cabin).getByText('2 Bathrooms · 1 Half Bath')).toBeInTheDocument();
    expect(within(cabin).getByText('TruPlan (22%)')).toBeInTheDocument();
    expect(within(cabin).getByText('Listed on Airbnb')).toBeInTheDocument();

    const loft = screen.getByRole('link', { name: /Seaside Loft/ });
    expect(within(loft).getByText('Studio')).toBeInTheDocument();
    expect(within(loft).getByText('1 Bathroom')).toBeInTheDocument();
    expect(
      within(loft).getByText(`No Bookings Tonight · next check-in ${shortDate(addDays(TODAY, 4))}`),
    ).toBeInTheDocument();
    expect(within(loft).getByText('No plan assigned')).toBeInTheDocument();
    expect(within(loft).getByText('Listing Not Synced')).toBeInTheDocument();
  });

  it('filters by who is in tonight and by archived, and searches by name, address or city', async () => {
    renderPage();
    await screen.findByText(/^Guest staying until/);
    const user = userEvent.setup();
    const show = screen.getByRole('group', { name: 'Show' });
    expect(
      within(show)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Active 2', 'Booked Tonight 1', 'Free Tonight 1', 'Archived 1']);

    await user.click(within(show).getByRole('button', { name: /^Booked Tonight/ }));
    expect(names()).toEqual(['Cedar Cabin']);
    await user.click(within(show).getByRole('button', { name: /^Free Tonight/ }));
    expect(names()).toEqual(['Seaside Loft']);

    await user.click(within(show).getByRole('button', { name: /^Archived/ }));
    expect(names()).toEqual(['Old Bungalow']);
    const bungalow = screen.getByRole('link', { name: /Old Bungalow/ });
    expect(within(bungalow).getByText('Archived Sep 1, 2026')).toBeInTheDocument();
    expect(within(bungalow).queryByText(/tonight/)).not.toBeInTheDocument();

    await user.click(within(show).getByRole('button', { name: /^Active/ }));
    const search = screen.getByRole('searchbox', { name: 'Search properties' });
    await user.type(search, 'beach');
    expect(names()).toEqual(['Seaside Loft']);
    await user.clear(search);
    await user.type(search, 'WHISTLER');
    expect(names()).toEqual(['Cedar Cabin']);

    await user.clear(search);
    await user.type(search, 'nowhere');
    expect(screen.getByText('No properties match “nowhere”.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear Filters' }));
    expect(names()).toEqual(['Cedar Cabin', 'Seaside Loft']);
  });

  it('deletes a property with no records from its card, once its name is typed', async () => {
    const { DELETE } = renderPage();
    await screen.findByText(/^Guest staying until/);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Delete Seaside Loft' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete Seaside Loft?' });
    const confirm = within(dialog).getByRole('button', { name: 'Delete Property' });
    await user.type(await within(dialog).findByRole('textbox'), 'Seaside');
    expect(confirm).toBeDisabled();
    await user.type(within(dialog).getByRole('textbox'), ' Loft');
    await user.click(confirm);

    expect(DELETE).toHaveBeenCalledWith('/v1/properties/{id}', { params: { path: { id: 'p2' } } });
    await waitFor(() => expect(names()).toEqual(['Cedar Cabin']));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(within(screen.getByRole('group', { name: 'Show' })).getAllByRole('button')[0]).toHaveTextContent('Active 1');
  });

  it('offers Archive instead for a property with records, and archives it from there', async () => {
    const { POST, DELETE } = renderPage();
    await screen.findByText(/^Guest staying until/);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Delete Cedar Cabin' }));
    const blocked = await screen.findByRole('dialog', { name: 'Cedar Cabin Can’t Be Deleted' });
    expect(within(blocked).getByText(/It has 1 booking\./)).toBeInTheDocument();
    expect(within(blocked).queryByRole('button', { name: 'Delete Property' })).not.toBeInTheDocument();
    await user.click(within(blocked).getByRole('button', { name: 'Archive Instead' }));

    const archive = await screen.findByRole('dialog', { name: 'Archive Cedar Cabin?' });
    await user.click(within(archive).getByRole('button', { name: 'Archive Property' }));
    expect(POST).toHaveBeenCalledWith('/v1/properties/{id}/archive', { params: { path: { id: 'p1' } } });
    expect(DELETE).not.toHaveBeenCalled();
    await waitFor(() => expect(names()).toEqual(['Seaside Loft']));
    expect(within(screen.getByRole('group', { name: 'Show' })).getAllByRole('button')[3]).toHaveTextContent(
      'Archived 2',
    );
  });
});
