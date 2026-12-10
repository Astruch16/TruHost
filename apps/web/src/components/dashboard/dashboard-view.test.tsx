import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import type { ApiClient } from '@truhost/api-client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router';
import { ApiContext } from '../../lib/api-context';
import type { Dashboard } from '../../lib/api-types';
import { queries } from '../../lib/queries';
import { DashboardView } from './dashboard-view';

/** One property, a month with nothing in it yet, and one expense missing its receipt. */
const DASHBOARD: Dashboard = {
  month: '2026-10',
  today: '2026-10-06',
  period: 'MONTH_TO_DATE',
  scope: { propertyId: 'p1', propertyCount: 1 },
  kpis: {
    grossCents: 0,
    stays: 0,
    incompleteBookings: 0,
    managementFeeCents: 0,
    feeRatesBps: [2200],
    nightsBooked: 0,
    availableNights: 31,
    occupancyBps: 0,
    avgNightlyEarningsCents: null,
    completeNights: 0,
    grossByStay: [],
    feeShareBps: null,
    nightsByDay: Array.from({ length: 31 }, () => ({ booked: 0, available: 1 })),
    nightlyLowCents: null,
    nightlyHighCents: null,
  },
  comparison: null,
  noComparisonReason: 'MONTH_NOT_ENDED',
  breakdown: { grossCents: 0, managementFeeCents: 0, ownerExpensesCents: 0, netToOwnersCents: 0, cleaningFeesCents: 0 },
  properties: [
    {
      id: 'p1',
      name: 'Fixture Suite',
      city: 'Chilliwack',
      province: 'BC',
      archived: false,
      hasPlan: true,
      feeRateBps: 2200,
      coverPhoto: null,
      occupancyBps: 0,
      nightsBooked: 0,
      grossCents: 0,
    },
  ],
  attention: {
    total: 1,
    counts: { PAYOUT_MISSING: 0, RECEIPT_MISSING: 1, NO_PLAN: 0, INVITE_PENDING: 0 },
    items: [
      {
        kind: 'RECEIPT_MISSING',
        id: 'e1',
        propertyId: 'p1',
        propertyName: 'Fixture Suite',
        title: 'Receipt missing',
        detail: 'Coffee pods, $24.99. Owner-borne expenses need a receipt.',
        date: '2026-10-03',
      },
    ],
  },
  upcoming: { total: 0, items: [] },
};

async function renderDashboard(dashboard: Dashboard = DASHBOARD) {
  const noop = () => undefined;
  const router = createRouter({
    routeTree: createRootRoute({
      component: () => (
        <DashboardView
          firstName="Preview"
          now={new Date('2026-10-06T09:30:00')}
          month="2026-10"
          onMonthChange={noop}
          scope={{ propertyId: 'p1', name: 'Fixture Suite' }}
          properties={[{ id: 'p1', name: 'Fixture Suite' }]}
          dashboard={dashboard}
          dashboardError={null}
          onRetryDashboard={noop}
          retryingDashboard={false}
          supplies={[]}
          damage={[]}
          onAction={noop}
          onAddProperty={noop}
          yearQuery={(through) => queries.dashboardYear({ GET: () => new Promise(noop) } as never, through, 'p1')}
        />
      ),
    }),
    history: createMemoryHistory({ initialEntries: ['/admin'] }),
  });
  const { container } = render(
    <ApiContext.Provider value={{ GET: vi.fn(() => new Promise(noop)) } as unknown as ApiClient}>
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ApiContext.Provider>,
  );
  await screen.findByRole('heading', { name: 'Property Performance' });
  return container;
}

const titles = (root: Element) => [...root.querySelectorAll('h2')].map((h) => h.textContent);

describe('dashboard layout', () => {
  it('closes the main column with Needs Attention, where Next 7 Days was', async () => {
    const container = await renderDashboard();
    const rail = container.querySelector('aside')!;
    const main = rail.previousElementSibling!;
    expect(titles(main)).toEqual(['Property Performance', 'Revenue Breakdown', 'Needs Attention']);
    expect(within(main as HTMLElement).getByText('Receipt missing')).toBeInTheDocument();
    expect(screen.queryByText('Next 7 Days')).not.toBeInTheDocument();
  });

  it('keeps quick actions, coming up, supplies and damage reports in the rail, damage last', async () => {
    const container = await renderDashboard();
    expect(titles(container.querySelector('aside')!)).toEqual([
      'Quick Actions',
      'Coming Up',
      'Supplies',
      'Damage Reports',
    ]);
  });

  it('lets the last card of each column grow, so the two columns end level on a wide screen', async () => {
    const container = await renderDashboard();
    const rail = container.querySelector('aside')!;
    const attention = screen.getByRole('heading', { name: 'Needs Attention' }).closest('section')!;
    // Needs Attention fills what's left of the main column; Damage Reports fills what's left of the rail.
    expect(attention).toHaveClass('flex-1');
    expect(attention.parentElement).toHaveClass('@[68.75rem]/content:flex-1');
    expect(rail.lastElementChild).toHaveClass('@[68.75rem]/content:flex-1');
  });

  it('offers Year to Date, and says nothing over the cards for the current month', async () => {
    await renderDashboard();
    expect(screen.getByText('Year to Date')).toBeInTheDocument();
    expect(screen.queryByText(/month to date/i)).not.toBeInTheDocument();
  });

  it('never names the month over the cards: the month picker already shows it', async () => {
    await renderDashboard({ ...DASHBOARD, period: 'COMPLETE' });
    // The row with the This Month / Year to Date / Trends switch holds the switch and nothing else.
    const row = screen.getByRole('group', { name: 'Show' }).parentElement!;
    expect(row).toHaveTextContent(/^This MonthYear to DateTrends$/);
  });
});
