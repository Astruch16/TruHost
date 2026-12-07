import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Booking } from '../../lib/api-types';
import { BookingsList } from './bookings-list';

const booking = (id: string, checkInDate: string, checkOutDate: string, extra: Partial<Booking> = {}): Booking => ({
  id,
  propertyId: 'p1',
  source: 'MANUAL',
  channel: 'AIRBNB',
  kind: 'GUEST',
  status: 'CONFIRMED',
  checkInDate,
  checkOutDate,
  nights: 2,
  guestName: 'Guest',
  payoutCents: 50_000,
  guestCleaningFeeCents: 3_500,
  ownerGrossCents: 46_500,
  complete: true,
  cancelledAt: null,
  ...extra,
});

const ITEMS = [
  booking('done', '2026-10-02', '2026-10-04', { guestName: 'Maya' }),
  booking('here', '2026-10-13', '2026-10-16', { guestName: 'Andrew', channel: 'VRBO' }),
  booking('owed', '2026-10-20', '2026-10-22', {
    guestName: 'Priya',
    payoutCents: null,
    guestCleaningFeeCents: null,
    ownerGrossCents: null,
    complete: false,
  }),
  booking('gone', '2026-10-24', '2026-10-26', { guestName: 'Chris', status: 'CANCELLED', complete: false }),
];

function renderList(props: Partial<Parameters<typeof BookingsList>[0]> = {}) {
  const onEdit = vi.fn();
  const onCancel = vi.fn();
  // The property's photo refetches property data when its signed link has expired, so it needs a query client.
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BookingsList
        month="2026-10"
        items={ITEMS}
        loading={false}
        error={null}
        updating={false}
        today="2026-10-14"
        onEdit={onEdit}
        onCancel={onCancel}
        {...props}
      />
    </QueryClientProvider>,
  );
  return { onEdit, onCancel };
}

const rowOf = (name: string) => screen.getByText(name).closest('tr')!;

describe('bookings list', () => {
  // How many of the stage bar's three segments are filled in a row.
  const filled = (name: string) => rowOf(name).querySelectorAll('[data-filled="true"]').length;

  it('says where each stay stands, as a stage bar that fills as the stay moves on', () => {
    renderList();
    expect(within(rowOf('Priya')).getByText('Upcoming')).toBeInTheDocument();
    expect(within(rowOf('Priya')).getByText(': stage 1 of 3')).toBeInTheDocument();
    expect(filled('Priya')).toBe(1);
    expect(within(rowOf('Andrew')).getByText('In house')).toBeInTheDocument();
    expect(filled('Andrew')).toBe(2);
    expect(within(rowOf('Maya')).getByText('Checked out')).toBeInTheDocument();
    expect(filled('Maya')).toBe(3);
    // Cancelled: no stage reached, three empty segments.
    expect(within(rowOf('Chris')).getByText('Cancelled')).toBeInTheDocument();
    expect(filled('Chris')).toBe(0);
    expect(rowOf('Chris').querySelectorAll('[data-filled]')).toHaveLength(3);
    // A cancelled stay can still be edited (a late payout), not cancelled again.
    expect(within(rowOf('Chris')).getByRole('button', { name: /Edit booking/ })).toBeInTheDocument();
    expect(within(rowOf('Chris')).queryByRole('button', { name: /Cancel booking/ })).not.toBeInTheDocument();
  });

  it('puts the platform in its own column', () => {
    renderList();
    const platform = screen.getAllByRole('columnheader').findIndex((h) => h.textContent === 'Platform');
    expect(platform).toBe(2);
    expect(rowOf('Andrew').cells[platform]).toHaveTextContent('Vrbo');
    expect(rowOf('Maya').cells[platform]).toHaveTextContent('Airbnb');
  });

  it('offers to add a missing payout under Payout, which opens the booking', async () => {
    const { onEdit } = renderList();
    const owed = rowOf('Priya');
    const payout = screen.getAllByRole('columnheader').findIndex((h) => h.textContent === 'Payout');
    // The button and why, centred under the Payout heading; nothing yet under the other two; no pill repeating it.
    expect(owed.cells[payout]).toHaveTextContent('Add payoutWaiting on payout');
    expect(owed.cells[payout]).toHaveClass('text-center');
    expect(screen.getByRole('columnheader', { name: 'Payout' })).toHaveClass('text-center');
    expect(within(owed).getAllByText('—')).toHaveLength(2);
    expect(within(owed).queryByText('Payout pending')).not.toBeInTheDocument();
    await userEvent.click(within(owed).getByRole('button', { name: 'Add payout' }));
    expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ id: 'owed' }));
    expect(within(rowOf('Maya')).queryByRole('button', { name: 'Add payout' })).not.toBeInTheDocument();
    expect(within(rowOf('Maya')).getByText('$465.00')).toBeInTheDocument();
  });

  it('marks a payout that is in without its cleaning fee, and says an owner stay has no payout', () => {
    renderList({
      items: [
        booking('part', '2026-10-05', '2026-10-07', {
          guestName: 'Noor',
          guestCleaningFeeCents: null,
          ownerGrossCents: null,
          complete: false,
        }),
        booking('own', '2026-10-08', '2026-10-10', {
          kind: 'OWNER_STAY',
          guestName: null,
          payoutCents: null,
          guestCleaningFeeCents: null,
          ownerGrossCents: null,
        }),
      ],
    });
    const part = rowOf('Noor');
    expect(within(part).getByText('$500.00')).toBeInTheDocument();
    expect(within(part).getByText('Payout pending')).toBeInTheDocument();
    expect(within(part).queryByRole('button', { name: 'Add payout' })).not.toBeInTheDocument();
    const own = rowOf('Owner stay');
    expect(within(own).getByText('No payout')).toBeInTheDocument();
    expect(within(own).getAllByText('—')).toHaveLength(2);
    expect(within(own).queryByRole('button', { name: 'Add payout' })).not.toBeInTheDocument();
  });

  it('filters with counts, and says so when a filter is empty', async () => {
    renderList({ items: ITEMS.slice(0, 2) });
    const filters = screen.getByRole('group', { name: 'Show' });
    // Filters with nothing in them are left out.
    expect(within(filters).queryByRole('button', { name: /Waiting on payout/ })).not.toBeInTheDocument();
    expect(within(filters).getByRole('button', { name: 'All 2' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(within(filters).getByRole('button', { name: 'In house 1' }));
    expect(within(filters).getByRole('button', { name: 'In house 1' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Andrew')).toBeInTheDocument();
    expect(screen.queryByText('Maya')).not.toBeInTheDocument();
  });

  it('shows the property only when there are several', () => {
    renderList({ propertyName: () => 'Petersburg Retreat', propertyColor: () => '#2B8BD0' });
    expect(screen.getByRole('columnheader', { name: 'Property' })).toBeInTheDocument();
    // The row's hover box is in the property's colour.
    expect(rowOf('Maya')).toHaveClass('row-outline');
    expect(rowOf('Maya').style.getPropertyValue('--row-outline')).toBe('#2B8BD0');
  });

  it("shows the property's cover photo in a circle beside its name, ringed in its colour", () => {
    renderList({
      propertyName: () => 'Petersburg Retreat',
      propertyColor: () => '#2B8BD0',
      propertyPhoto: () => ({ url: 'https://r2.test/thumb?sig=1', scene: 0 }),
    });
    const photo = within(rowOf('Maya')).getByText('Petersburg Retreat').previousElementSibling as HTMLElement;
    expect(photo).toHaveAttribute('data-property-photo');
    expect(photo).toHaveClass('rounded-full');
    expect(photo.style.boxShadow).toContain('#2B8BD0');
    // Decorative: the name beside it says which property it is.
    expect(photo).toHaveAttribute('aria-hidden', 'true');
    const img = photo.querySelector('img')!;
    expect(img).toHaveAttribute('src', 'https://r2.test/thumb?sig=1');
    expect(img).toHaveAttribute('alt', '');
  });

  it("shows the property's stand-in scene when it has no cover photo, never its initials", () => {
    renderList({
      propertyName: () => 'Petersburg Retreat',
      propertyColor: () => '#2B8BD0',
      propertyPhoto: () => ({ url: null, scene: 1 }),
    });
    const photo = within(rowOf('Maya')).getByText('Petersburg Retreat').previousElementSibling as HTMLElement;
    expect(photo.querySelector('img')).toBeNull();
    expect(photo.querySelector('svg')).not.toBeNull();
    expect(photo).toHaveTextContent('');
  });
});
