import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ApiClient } from '@truhost/api-client';
import { OWN_PROPERTY_PLAN_ID } from '@truhost/shared';
import { ApiContext } from '../../lib/api-context';
import { ManagementCard } from './management-card';
import { MonthOverview } from './month-overview';

const ok = (data: unknown) => ({ data, response: new Response(null, { status: 200 }) });
const truPlan = { id: 'p-tru', name: 'TruPlan', managementFeeBps: 2200 };
const ownPlan = { id: OWN_PROPERTY_PLAN_ID, name: 'Own property', managementFeeBps: 0 };
const period = (plan: typeof truPlan) => ({ id: 'pp1', plan, effectiveFrom: '2026-10-01', effectiveTo: null });

function renderWith(node: React.ReactNode, GET: (path: string) => unknown, POST = vi.fn()) {
  const api = { GET: vi.fn(async (path: string) => ok(GET(path))), POST } as unknown as ApiClient;
  render(
    <ApiContext.Provider value={api}>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        {node}
      </QueryClientProvider>
    </ApiContext.Provider>,
  );
  return { POST };
}

describe('Management fee card', () => {
  it('lets an admin switch their own property to no fee, after confirming', async () => {
    const user = userEvent.setup();
    let current = period(truPlan);
    const POST = vi.fn(async () => {
      current = period(ownPlan);
      return ok({ current, history: [current] });
    });
    renderWith(<ManagementCard propertyId="p1" canMarkOwn />, () => ({ current, history: [current] }), POST);
    expect(await screen.findByText(/TruPlan/)).toHaveTextContent('TruPlan · 22%');
    // The 3D icons: coins and wallet for a fee, the front door once it's the owner's own property.
    expect(document.querySelector('[data-toy-icon]')).toHaveAttribute('data-toy-icon', 'details/cleaner-pay');
    await user.click(screen.getByRole('button', { name: 'No Fee: It’s My Own Property' }));
    const dialog = screen.getByRole('dialog', { name: 'Stop Charging a Fee on Your Own Property?' });
    await user.click(within(dialog).getByRole('button', { name: 'Switch to No Fee' }));
    expect(POST).toHaveBeenCalledWith('/v1/properties/{id}/plan/correct', {
      params: { path: { id: 'p1' } },
      body: { planId: OWN_PROPERTY_PLAN_ID },
    });
    expect(await screen.findByText('No management fee')).toBeInTheDocument();
    expect(document.querySelector('[data-toy-icon]')).toHaveAttribute('data-toy-icon', 'rooms/entry');
  });

  it('shows the plan without the switch to owners', async () => {
    renderWith(<ManagementCard propertyId="p1" canMarkOwn={false} />, () => ({
      current: period(truPlan),
      history: [],
    }));
    expect(await screen.findByText(/TruPlan/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /my own property/ })).not.toBeInTheDocument();
  });
});

describe('Your month', () => {
  const summary = (over: object) => ({
    propertyId: 'p1',
    month: '2026-10',
    daysInMonth: 31,
    nightsBooked: 12,
    ownerStayNights: 0,
    blockNights: 0,
    availableNights: 31,
    occupancyBps: 3871,
    stays: 3,
    grossCents: 240_000,
    plan: { id: truPlan.id, name: 'TruPlan' },
    managementFeeBps: 2200,
    managementFeeCents: 52_800,
    ownerExpensesCents: 6_420,
    netCents: 180_780,
    avgNightlyEarningsCents: 20_000,
    incompleteBookings: 1,
    expensesMissingReceipt: 0,
    ...over,
  });

  it('leads with what the owner earned, then reads as a statement', async () => {
    renderWith(<MonthOverview propertyId="p1" month="2026-10" onMonthChange={vi.fn()} />, () => summary({}));
    expect((await screen.findAllByText('$1,807.80')).length).toBe(2); // the headline and the statement's total
    expect(screen.getByText('12 of 31')).toBeInTheDocument();
    expect(screen.getByText(/1 stay is waiting on a payout/)).toBeInTheDocument();
    // Gross, each deduction with what it is and its share, then what's kept.
    const statement = screen.getByRole('region', { name: 'Breakdown' });
    expect(
      within(statement)
        .getAllByRole('term')
        .map((t) => t.textContent),
    ).toEqual(['Gross revenue', 'Management fee', 'Expenses']);
    // No coloured dots beside the lines or the net; the bar alone shows the split.
    expect(statement.querySelectorAll('span[class*="size-2.5"].rounded-full')).toHaveLength(0);
    expect(within(statement).getByText('TruPlan · 22% of gross')).toBeInTheDocument();
    expect(within(statement).getByText('−$528.00')).toBeInTheDocument();
    expect(within(statement).getByText('−$64.20')).toBeInTheDocument();
    expect(within(statement).getByText('You Keep 75%')).toBeInTheDocument();
    // Each deduction's share of gross sits under its amount.
    expect(within(statement).getByText('22% of gross')).toBeInTheDocument();
    expect(within(statement).getByText('3% of gross')).toBeInTheDocument();
    // The 3D icons: piggy bank, coins and wallet, receipt.
    expect([...statement.querySelectorAll('[data-toy-icon]')].map((e) => e.getAttribute('data-toy-icon'))).toEqual([
      'empty-states/revenue',
      'details/cleaner-pay',
      'empty-states/no-receipts',
    ]);
  });

  it('says there’s no fee on an own property, and no expenses, in words', async () => {
    renderWith(<MonthOverview propertyId="p1" month="2026-10" onMonthChange={vi.fn()} />, () =>
      summary({
        plan: { id: OWN_PROPERTY_PLAN_ID, name: 'Own property' },
        managementFeeBps: 0,
        managementFeeCents: 0,
        ownerExpensesCents: 0,
        netCents: 240_000,
      }),
    );
    const statement = await screen.findByRole('region', { name: 'Breakdown' });
    expect(within(statement).getByText('Own property · no fee')).toBeInTheDocument();
    expect(within(statement).getByText('No fee')).toBeInTheDocument();
    expect(statement.querySelector('[data-toy-icon="rooms/entry"]')).toBeInTheDocument();
    expect(within(statement).getByText('None this month')).toBeInTheDocument();
    expect(within(statement).getByText('You Keep 100%')).toBeInTheDocument();
    // Nothing reads "−$0.00".
    expect(screen.queryByText(/−\$0\.00/)).not.toBeInTheDocument();
  });

  it('keeps the same shape in an empty month (no collapse, so switching months doesn’t jump)', async () => {
    renderWith(<MonthOverview propertyId="p1" month="2026-11" onMonthChange={vi.fn()} />, () =>
      summary({
        month: '2026-11',
        nightsBooked: 0,
        stays: 0,
        grossCents: 0,
        managementFeeCents: 0,
        ownerExpensesCents: 0,
        netCents: 0,
        incompleteBookings: 0,
      }),
    );
    const statement = await screen.findByRole('region', { name: 'Breakdown' });
    expect(within(statement).getAllByRole('term')).toHaveLength(3);
    expect(within(statement).getByText('No stays this month')).toBeInTheDocument();
    expect(within(statement).getByText('None this month')).toBeInTheDocument();
  });
});
