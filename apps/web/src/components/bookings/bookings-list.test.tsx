import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
  render(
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
    />,
  );
  return { onEdit, onCancel };
}

const rowOf = (name: string) => screen.getByText(name).closest('tr')!;

describe('bookings list', () => {
  it('says where each stay stands', () => {
    renderList();
    expect(within(rowOf('Maya')).getByText('Checked out')).toBeInTheDocument();
    expect(within(rowOf('Andrew')).getByText('In house')).toBeInTheDocument();
    expect(within(rowOf('Andrew')).getByText('Vrbo')).toBeInTheDocument();
    expect(within(rowOf('Priya')).getByText('Upcoming')).toBeInTheDocument();
    expect(within(rowOf('Chris')).getByText('Cancelled')).toBeInTheDocument();
    // A cancelled stay can still be edited (a late payout), not cancelled again.
    expect(within(rowOf('Chris')).getByRole('button', { name: /Edit booking/ })).toBeInTheDocument();
    expect(within(rowOf('Chris')).queryByRole('button', { name: /Cancel booking/ })).not.toBeInTheDocument();
  });

  it('offers to add a missing payout in place of the empty money cells, which opens the booking', async () => {
    const { onEdit } = renderList();
    const owed = rowOf('Priya');
    expect(within(owed).getByText('Waiting on payout')).toBeInTheDocument();
    // One cell across Payout, Cleaning fee and Owner gross: no dashes, and no second status pill saying the same.
    expect(within(owed).getByText('Waiting on payout').closest('td')).toHaveAttribute('colspan', '3');
    expect(within(owed).queryByText('—')).not.toBeInTheDocument();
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
    expect(within(own).getByText('No payout').closest('td')).toHaveAttribute('colspan', '3');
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
    const name = within(rowOf('Maya')).getByText('Petersburg Retreat');
    // The property's colour bead sits beside its name.
    expect(name.previousElementSibling).toHaveStyle({ background: '#2B8BD0' });
  });
});
