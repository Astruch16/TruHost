import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ApiClient } from '@truhost/api-client';
import { ApiContext } from '../../lib/api-context';
import { addMonths, monthKey } from '../../lib/months';
import { PropertyCalendarDialog } from './property-calendar-dialog';

const month = monthKey();
const booking = (id: string, a: string, b: string, guestName: string, status = 'CONFIRMED') => ({
  id,
  propertyId: 'p1',
  kind: 'GUEST',
  channel: 'AIRBNB',
  source: 'MANUAL',
  status,
  checkInDate: `${month}-${a}`,
  checkOutDate: `${month}-${b}`,
  nights: Number(b) - Number(a),
  guestName,
  guestCount: 2,
  externalId: null,
  payoutCents: 45_000,
  guestCleaningFeeCents: 9_500,
  taxesCollectedCents: null,
  ownerGrossCents: 35_500,
  complete: true,
  notes: null,
  cancelledAt: status === 'CANCELLED' ? '2026-01-01T00:00:00.000Z' : null,
  version: 1,
});

function renderDialog() {
  const get = vi.fn((path: string) =>
    Promise.resolve({
      data:
        path === '/v1/bookings'
          ? { items: [booking('a', '03', '06', 'Maya'), booking('b', '12', '14', 'Riley', 'CANCELLED')] }
          : { items: [] },
      response: new Response(null, { status: 200 }),
    }),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <ApiContext.Provider value={{ GET: get } as unknown as ApiClient}>
      <QueryClientProvider client={client}>
        <PropertyCalendarDialog property={{ id: 'p1', name: 'Petersburg Retreat' }} open onOpenChange={() => {}} />
      </QueryClientProvider>
    </ApiContext.Provider>,
  );
  return { get };
}

describe('PropertyCalendarDialog', () => {
  it('shows this property’s confirmed stays for this month, asking only for its bookings', async () => {
    const { get } = renderDialog();
    expect(screen.getByRole('dialog', { name: 'Petersburg Retreat Calendar' })).toBeInTheDocument();
    expect((await screen.findAllByRole('button', { name: /^Maya · 3 nights/ })).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /^Riley/ })).not.toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/v1/bookings', {
      params: { query: { from: `${month}-01`, to: expect.any(String), propertyId: 'p1' } },
    });
  });

  it('opens a stay’s details from its bar', async () => {
    renderDialog();
    await userEvent.click((await screen.findAllByRole('button', { name: /^Maya · 3 nights/ }))[0]!);
    expect(await screen.findByRole('dialog', { name: 'Maya' })).toBeInTheDocument();
  });

  it('adds a booking at this property', async () => {
    renderDialog();
    await screen.findAllByRole('button', { name: /^Maya/ });
    await userEvent.click(screen.getByRole('button', { name: 'Add booking' }));
    expect(await screen.findByRole('dialog', { name: 'Add Booking' })).toBeInTheDocument();
  });

  it('slides the next month in from the side it moves towards, its height gliding to fit', async () => {
    renderDialog();
    await screen.findAllByRole('button', { name: /^Maya/ });
    const shown = () => screen.getByRole('dialog').querySelector('[data-month]')!;
    // Opening: no slide.
    expect(shown()).not.toHaveClass('animate-slide-from-right');
    expect(shown()).not.toHaveClass('animate-slide-from-left');

    await userEvent.click(screen.getByRole('button', { name: 'Next month' }));
    await waitFor(() => expect(shown()).toHaveAttribute('data-month', addMonths(month, 1)));
    expect(shown()).toHaveClass('animate-slide-from-right');
    // Inside a box whose height glides (AnimatedHeight).
    expect(shown().parentElement?.parentElement).toHaveClass('transition-[height]');

    await userEvent.click(screen.getByRole('button', { name: 'Previous month' }));
    await waitFor(() => expect(shown()).toHaveAttribute('data-month', month));
    expect(shown()).toHaveClass('animate-slide-from-left');
  });
});
