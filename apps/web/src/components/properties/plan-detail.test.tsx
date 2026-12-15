import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ApiClient } from '@truhost/api-client';
import { ApiContext } from '../../lib/api-context';
import { PlanDetail } from './plan-detail';

const ok = (data: unknown) => Promise.resolve({ data, response: new Response(null, { status: 200 }) });
const truPlan = { id: 'plan1', name: 'TruPlan', managementFeeBps: 2200 };
const lite = { id: 'plan2', name: 'Lite', managementFeeBps: 1500 };

function renderTile(history: unknown[]) {
  const post = vi.fn(() => ok({}));
  const api = {
    GET: (path: string) =>
      path === '/v1/plans'
        ? ok({
            items: [
              { ...truPlan, archivedAt: null },
              { ...lite, archivedAt: null },
            ],
          })
        : ok({ current: history[0] ?? null, history }),
    POST: post,
  } as unknown as ApiClient;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <ApiContext.Provider value={api}>
      <QueryClientProvider client={client}>
        <dl>
          <PlanDetail propertyId="p1" />
        </dl>
      </QueryClientProvider>
    </ApiContext.Provider>,
  );
  return { post };
}

describe('PlanDetail', () => {
  it('shows the plan in force, its fee and since when, with earlier plans under History', async () => {
    renderTile([
      { id: 'a', plan: truPlan, effectiveFrom: '2026-07-01', effectiveTo: null },
      { id: 'b', plan: lite, effectiveFrom: '2026-01-01', effectiveTo: '2026-07-01' },
    ]);
    await screen.findAllByText('TruPlan');
    const value = screen.getByText('Management plan', { selector: 'dt' }).nextElementSibling;
    expect(value).toHaveTextContent('TruPlan · 22% of grossSince July 2026');
    expect(screen.getByText('History')).toBeInTheDocument();
  });

  it('says when no plan is assigned, and has no History for a single plan', async () => {
    renderTile([]);
    expect(await screen.findByText('No plan assigned')).toBeInTheDocument();
    expect(screen.queryByText('History')).not.toBeInTheDocument();
  });

  it('opens a small form from Change, assigns the plan from the first of the month, and closes again', async () => {
    const { post } = renderTile([{ id: 'a', plan: truPlan, effectiveFrom: '2026-07-01', effectiveTo: null }]);
    await screen.findByText('TruPlan');
    expect(screen.queryByRole('form', { name: 'Change plan' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Change plan' }));
    const form = screen.getByRole('form', { name: 'Change plan' });
    expect(screen.queryByRole('button', { name: 'Change plan' })).not.toBeInTheDocument();

    await userEvent.click(within(form).getByRole('combobox', { name: 'Plan' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Lite (15%)' }));
    await userEvent.click(within(form).getByRole('button', { name: 'Assign Plan' }));

    expect(post).toHaveBeenCalledWith('/v1/properties/{id}/plan', {
      params: { path: { id: 'p1' } },
      body: { planId: 'plan2', effectiveFrom: expect.stringMatching(/^\d{4}-\d{2}-01$/) },
    });
    expect(await screen.findByRole('button', { name: 'Change plan' })).toBeInTheDocument();
    // It glides shut, then goes.
    await waitFor(() => expect(screen.queryByRole('form', { name: 'Change plan' })).not.toBeInTheDocument());
  });

  it('closes the form on Cancel without assigning anything', async () => {
    const { post } = renderTile([{ id: 'a', plan: truPlan, effectiveFrom: '2026-07-01', effectiveTo: null }]);
    await userEvent.click(await screen.findByRole('button', { name: 'Change plan' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('form', { name: 'Change plan' })).not.toBeInTheDocument());
    expect(post).not.toHaveBeenCalled();
  });
});
