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
import { OWN_PROPERTY_PLAN_ID, type Plan } from '@truhost/shared';
import { ApiContext } from '../../lib/api-context';
import { bpsToPercentInput, groupPlans } from '../../lib/plans';
import { PlansPage } from './plans-page';

const ok = (data: unknown, status = 200) => Promise.resolve({ data, response: new Response(null, { status }) });

const plan = (over: Partial<Plan> = {}): Plan => ({
  id: 'plan-1',
  name: 'TruPlan',
  description: 'Full-service management',
  managementFeeBps: 2200,
  inUse: true,
  properties: [
    { id: 'p1', name: 'Cedar Cabin' },
    { id: 'p2', name: 'Lake Suite' },
  ],
  archivedAt: null,
  ...over,
});
const own = plan({ id: OWN_PROPERTY_PLAN_ID, name: 'Own property', managementFeeBps: 0, properties: [] });
const lite = plan({
  id: 'plan-2',
  name: 'Lite',
  description: null,
  managementFeeBps: 1250,
  inUse: false,
  properties: [],
});
const old = plan({ id: 'plan-3', name: 'Launch offer', properties: [], archivedAt: '2026-09-01T17:00:00Z' });

function renderPage(plans: Plan[], api: Partial<Record<'POST' | 'PATCH', unknown>> = {}) {
  const GET = vi.fn((path: string) =>
    ok({ items: path === '/v1/plans' ? plans : [{ id: 'p1', name: 'Cedar Cabin', coverPhoto: null }] }),
  );
  const root = createRootRoute();
  const page = createRoute({ getParentRoute: () => root, path: '/', component: PlansPage });
  const router = createRouter({ routeTree: root.addChildren([page]), history: createMemoryHistory() });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <ApiContext.Provider value={{ GET, ...api } as unknown as ApiClient}>
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ApiContext.Provider>,
  );
  return { GET };
}

describe('plan helpers', () => {
  it('writes a rate as it is typed', () => {
    expect([2200, 1250, 0, 1255, 10000].map(bpsToPercentInput)).toEqual(['22', '12.5', '0', '12.55', '100']);
  });

  it('puts the most-used plan first and sets archived plans apart', () => {
    const { active, archived } = groupPlans([old, lite, own, plan()]);
    expect(active.map((p) => p.name)).toEqual(['TruPlan', 'Lite', 'Own property']);
    expect(archived.map((p) => p.name)).toEqual(['Launch offer']);
  });
});

describe('the plans page', () => {
  it('shows each plan’s rate and the properties on it', async () => {
    renderPage([own, plan(), lite, old]);
    const list = await screen.findByRole('list', { name: 'Plans' });
    const cards = within(list).getAllByRole('heading', { level: 2 });
    expect(cards.map((h) => h.textContent)).toEqual(['TruPlan', 'Lite', 'Own property']);

    const truPlan = within(list).getByRole('listitem', { name: 'TruPlan' });
    expect(within(truPlan).getByText('22%')).toBeInTheDocument();
    expect(within(truPlan).getByText('Rate locked')).toBeInTheDocument();
    expect(within(truPlan).getByRole('link', { name: 'Cedar Cabin' })).toHaveAttribute('href', '/admin/properties/p1');
    expect(within(truPlan).getByRole('link', { name: 'Lake Suite' })).toBeInTheDocument();

    const unused = within(list).getByRole('listitem', { name: 'Lite' });
    expect(within(unused).getByText('12.5%')).toBeInTheDocument();
    expect(within(unused).queryByText('Rate locked')).not.toBeInTheDocument();
    expect(within(unused).getByText('No properties on this plan.')).toBeInTheDocument();
  });

  it('never offers to archive the built-in plan, and shows archived plans without actions', async () => {
    renderPage([own, plan(), old]);
    const list = await screen.findByRole('list', { name: 'Plans' });
    const builtIn = within(list).getByRole('listitem', { name: 'Own property' });
    expect(within(builtIn).getByText('Built in')).toBeInTheDocument();
    expect(within(builtIn).getByRole('button', { name: 'Edit Own property' })).toBeInTheDocument();
    expect(within(builtIn).queryByRole('button', { name: /Archive/ })).not.toBeInTheDocument();

    const archived = screen.getByRole('region', { name: 'Archived' });
    const card = within(archived).getByRole('listitem', { name: 'Launch offer' });
    expect(within(card).getByText('Archived Sep 1, 2026')).toBeInTheDocument();
    expect(within(card).queryByRole('button')).not.toBeInTheDocument();
  });

  it('has no Archived group when nothing is archived', async () => {
    renderPage([plan()]);
    await screen.findByRole('list', { name: 'Plans' });
    expect(screen.queryByRole('region', { name: 'Archived' })).not.toBeInTheDocument();
  });

  it('adds a plan from a dialog, checking the percentage first', async () => {
    const POST = vi.fn(() => ok(lite, 201));
    const { GET } = renderPage([plan()], { POST });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'New plan' }));
    const dialog = screen.getByRole('dialog', { name: 'New Plan' });
    await user.type(within(dialog).getByLabelText(/Name/), 'Lite');
    await user.type(within(dialog).getByLabelText(/Fee/), 'twelve');
    await user.click(within(dialog).getByRole('button', { name: 'Create plan' }));
    expect(within(dialog).getByText('Enter a percentage like 22 or 12.5')).toBeInTheDocument();
    expect(POST).not.toHaveBeenCalled();

    await user.clear(within(dialog).getByLabelText(/Fee/));
    await user.type(within(dialog).getByLabelText(/Fee/), '12.5');
    await user.click(within(dialog).getByRole('button', { name: 'Create plan' }));
    expect(POST).toHaveBeenCalledWith('/v1/plans', {
      body: { name: 'Lite', description: null, managementFeeBps: 1250 },
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    // The list is fetched again.
    expect(GET.mock.calls.filter(([path]) => path === '/v1/plans').length).toBeGreaterThan(1);
  });

  it('edits a plan in use without touching its locked rate', async () => {
    const PATCH = vi.fn(() => ok(plan()));
    renderPage([plan()], { PATCH });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Edit TruPlan' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit Plan' });
    expect(within(dialog).getByLabelText(/Fee/)).toBeDisabled();
    expect(within(dialog).getByLabelText(/Fee/)).toHaveValue('22');
    expect(within(dialog).getByText(/The rate is locked/)).toBeInTheDocument();
    await user.clear(within(dialog).getByLabelText(/Description/));
    await user.type(within(dialog).getByLabelText(/Description/), 'Everything');
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    expect(PATCH).toHaveBeenCalledWith('/v1/plans/{id}', {
      params: { path: { id: 'plan-1' } },
      body: { name: 'TruPlan', description: 'Everything' },
    });
  });

  it('changes the rate of a plan no property has used', async () => {
    const PATCH = vi.fn(() => ok(lite));
    renderPage([lite], { PATCH });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Edit Lite' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit Plan' });
    expect(within(dialog).queryByText(/The rate is locked/)).not.toBeInTheDocument();
    await user.clear(within(dialog).getByLabelText(/Fee/));
    await user.type(within(dialog).getByLabelText(/Fee/), '15');
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    expect(PATCH).toHaveBeenCalledWith('/v1/plans/{id}', {
      params: { path: { id: 'plan-2' } },
      body: { name: 'Lite', description: null, managementFeeBps: 1500 },
    });
  });

  it('archives a plan only after confirming, saying how many properties are on it', async () => {
    const POST = vi.fn(() => ok(plan({ archivedAt: '2026-12-07T18:00:00Z' })));
    renderPage([plan()], { POST });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Archive TruPlan' }));
    const dialog = screen.getByRole('dialog', { name: 'Archive TruPlan?' });
    expect(within(dialog).getByText(/2 properties are on this plan and will stay on it/)).toBeInTheDocument();
    expect(POST).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Archive plan' }));
    expect(POST).toHaveBeenCalledWith('/v1/plans/{id}/archive', { params: { path: { id: 'plan-1' } } });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
