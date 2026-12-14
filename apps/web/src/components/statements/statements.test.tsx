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
import type { ReactNode } from 'react';
import { ApiContext } from '../../lib/api-context';
import type { Statement } from '../../lib/api-types';
import {
  CEDAR_DRAFT,
  CEDAR_FINALIZED,
  CEDAR_RELEASED,
  SEASIDE_DRAFT,
  SEPTEMBER,
} from '../../lib/dev-statement-fixtures';
import { StatementDetail } from './statement-detail';
import { StatementsPage } from './statements-page';

const ok = (data: unknown, status = 200) => Promise.resolve({ data, response: new Response(null, { status }) });

/** Renders `ui` inside a router (the pages link to each other) with a fake API. */
function renderWith(api: Partial<ApiClient>, ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const root = createRootRoute();
  const page = createRoute({ getParentRoute: () => root, path: '/', component: () => <>{ui}</> });
  const other = createRoute({ getParentRoute: () => root, path: '$', component: () => <p>Elsewhere</p> });
  const router = createRouter({
    routeTree: root.addChildren([page, other]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  });
  render(
    <ApiContext.Provider value={api as ApiClient}>
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ApiContext.Provider>,
  );
}

const detailApi = (statement: Statement, post: ReturnType<typeof vi.fn> = vi.fn(() => ok(statement))) => ({
  api: { GET: vi.fn(() => ok(statement)), POST: post } as unknown as Partial<ApiClient>,
  post,
});

describe('Statements page', () => {
  it('lists each property with its state, net and what to do next', async () => {
    const post = vi.fn(() => ok({ ...CEDAR_DRAFT, id: 's-kits' }));
    renderWith(
      { GET: vi.fn(() => ok(SEPTEMBER)), POST: post } as unknown as Partial<ApiClient>,
      <StatementsPage month="2026-09" onMonthChange={() => undefined} />,
    );
    const table = await screen.findByRole('table', { name: 'Statements for September 2026' });
    // A labelled column each (the last, for the action, is named for screen readers only).
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual(['Property', 'Status', 'To do', 'Progress', 'Nights', 'Gross', 'Net to owner', 'Action']);
    const rows = within(table).getAllByRole('row').slice(1);
    const text = rows.map((r) => r.textContent);
    // Each row starts with the property's picture in a circle.
    for (const row of rows) {
      expect(row.querySelector('[data-property-photo]')).not.toBeNull();
    }
    const cells = within(rows[0]!).getAllByRole('cell');
    expect(cells[1]!.textContent).toBe('Finalized');
    expect(cells[2]!.textContent).toBe('Ready to release');
    expect(cells[5]!.textContent).toBe('$3,980.00');
    expect(cells[6]!.textContent).toContain('$2,762.15');
    expect(text[0]).toContain('Cedar Cabin');
    expect(text[0]).toContain('Finalized');
    expect(text[0]).toContain('$2,762.15');
    expect(text[1]).toContain('Paid Oct 5');
    expect(text[3]).toContain('1 to fix');
    expect(text[3]).toContain('1 payout pending');
    expect(screen.getByRole('link', { name: 'Release: Cedar Cabin' })).toBeInTheDocument();

    expect(screen.getByRole('link', { name: 'Review: Seaside Loft' })).toBeInTheDocument();
    // Steps reached, read aloud.
    expect(within(rows[0]!).getByRole('list', { name: 'Steps' }).textContent).toBe(
      'Draft: doneFinalized: doneReleased: not yet',
    );
    expect(within(rows[2]!).getByRole('list', { name: 'Steps' }).textContent).toBe(
      'Draft: not yetFinalized: not yetReleased: not yet',
    );

    // The month at a glance, and what's left to do.
    expect(screen.getByRole('img', { name: '1 not started, 1 draft, 1 finalized, 1 released' })).toBeInTheDocument();
    for (const next of [
      'Start 1 draft',
      'Fix 1 issue before finalizing',
      '1 payout not entered yet',
      'Review and finalize 1 draft',
      'Release 1 payout',
    ]) {
      expect(screen.getByText(next)).toBeInTheDocument();
    }
    // Each step has a 3D icon from the set.
    const icon = (text: string) =>
      screen.getByText(text).closest('li')?.querySelector('[data-toy-icon]')?.getAttribute('data-toy-icon');
    expect(icon('Start 1 draft')).toBe('notices/monthly-statement');
    expect(icon('Fix 1 issue before finalizing')).toBe('expense-categories/repairs-maintenance');
    expect(icon('1 payout not entered yet')).toBe('empty-states/nothing-coming-up');
    expect(icon('Review and finalize 1 draft')).toBe('expense-categories/licensing-permits');
    expect(icon('Release 1 payout')).toBe('details/cleaner-pay');
    // The count cards are white, outlined in the colour of their dots.
    const draftCount = screen.getByText('Draft', { selector: 'dt' }).parentElement!;
    expect(draftCount).toHaveClass('bg-surface', 'border-lavender-mid');

    await userEvent.click(within(rows[2]!).getByRole('button', { name: 'Start Draft' }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/v1/properties/{id}/statements', {
        params: { path: { id: 'p-kits' } },
        body: { month: '2026-09' },
      }),
    );
  });

  it('narrows the list to one status', async () => {
    renderWith(
      { GET: vi.fn(() => ok(SEPTEMBER)) } as unknown as Partial<ApiClient>,
      <StatementsPage month="2026-09" onMonthChange={() => undefined} />,
    );
    const table = await screen.findByRole('table', { name: 'Statements for September 2026' });
    const names = () =>
      within(table)
        .getAllByRole('row')
        .slice(1)
        .map((r) => within(r).getAllByRole('cell')[0]!.textContent);
    expect(names()).toEqual(['Cedar Cabin', 'Harbour Suite', 'Kits Garden Suite', 'Seaside Loft']);

    const show = screen.getByRole('group', { name: 'Show' });
    expect(
      within(show)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['All 4', 'Not Started 1', 'Draft 1', 'Finalized 1', 'Released 1']);
    await userEvent.click(within(show).getByRole('button', { name: /^Draft/ }));
    expect(names()).toEqual(['Seaside Loft']);
    await userEvent.click(within(show).getByRole('button', { name: /^All/ }));
    expect(names()).toHaveLength(4);
    // Four properties fit on one page.
    expect(screen.queryByRole('navigation', { name: 'Statement pages' })).not.toBeInTheDocument();
  });

  it('says so when no statement is in the chosen status', async () => {
    const month = {
      ...SEPTEMBER,
      items: SEPTEMBER.items.filter((r) => r.state !== 'RELEASED'),
      totals: { ...SEPTEMBER.totals, counts: { ...SEPTEMBER.totals.counts, RELEASED: 0 } },
    };
    renderWith(
      { GET: vi.fn(() => ok(month)) } as unknown as Partial<ApiClient>,
      <StatementsPage month="2026-09" onMonthChange={() => undefined} />,
    );
    await screen.findByRole('table', { name: 'Statements for September 2026' });
    await userEvent.click(
      within(screen.getByRole('group', { name: 'Show' })).getByRole('button', { name: /^Released/ }),
    );
    expect(screen.getByText('No statements are released for September 2026.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('splits more than eight properties into pages, and starts a filter from its first page', async () => {
    const items = Array.from({ length: 11 }, (_, i) => ({
      ...SEPTEMBER.items[2]!,
      property: { id: `p-${i}`, name: `Property ${String(i + 1).padStart(2, '0')}`, archived: false },
      state: i < 9 ? ('NOT_STARTED' as const) : ('DRAFT' as const),
      statementId: i < 9 ? null : `s-${i}`,
    }));
    const month = {
      ...SEPTEMBER,
      items,
      totals: { ...SEPTEMBER.totals, counts: { NOT_STARTED: 9, DRAFT: 2, FINALIZED: 0, RELEASED: 0 } },
    };
    renderWith(
      { GET: vi.fn(() => ok(month)) } as unknown as Partial<ApiClient>,
      <StatementsPage month="2026-09" onMonthChange={() => undefined} />,
    );
    const rows = () =>
      within(screen.getByRole('table', { name: 'Statements for September 2026' }))
        .getAllByRole('row')
        .slice(1);
    await screen.findByRole('table', { name: 'Statements for September 2026' });
    expect(rows()).toHaveLength(8);
    expect(screen.getByText('Showing', { exact: false }).textContent).toBe('Showing 1–8 of 11');

    const pager = screen.getByRole('navigation', { name: 'Statement pages' });
    await userEvent.click(within(pager).getByRole('button', { name: 'Page 2' }));
    expect(rows()).toHaveLength(3);
    expect(rows()[0]!.textContent).toContain('Property 09');
    expect(screen.getByText('Showing', { exact: false }).textContent).toBe('Showing 9–11 of 11');

    // Nine not started: still two pages, back on the first.
    const show = screen.getByRole('group', { name: 'Show' });
    await userEvent.click(within(show).getByRole('button', { name: /^Not Started/ }));
    expect(rows()).toHaveLength(8);
    expect(within(pager).getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page');
    // Two drafts: one page, no pager.
    await userEvent.click(within(show).getByRole('button', { name: /^Draft/ }));
    expect(rows()).toHaveLength(2);
    expect(screen.queryByRole('navigation', { name: 'Statement pages' })).not.toBeInTheDocument();
  });
});

describe('Statement page', () => {
  it('keeps Finalize off while something blocks it, and says what', async () => {
    const { api } = detailApi(SEASIDE_DRAFT);
    renderWith(api, <StatementDetail statementId="s-seaside" />);
    expect(await screen.findByRole('button', { name: 'Finalize' })).toBeDisabled();
    expect(screen.getByText(/One expense needs a receipt/)).toBeInTheDocument();
    expect(screen.getByText('Missing Receipt')).toBeInTheDocument();
    expect(screen.getByText('Payout Not Entered')).toBeInTheDocument();
  });

  it('says what blocks it and which payouts it waits on, with their icons and where to go, and its progress', async () => {
    const { api } = detailApi(SEASIDE_DRAFT);
    renderWith(api, <StatementDetail statementId="s-seaside" />);
    const blockers = (await screen.findByText('Before this can be finalized')).closest('[role="alert"]') as HTMLElement;
    expect(blockers.querySelector('[data-toy-icon="expense-categories/repairs-maintenance"]')).not.toBeNull();
    expect(within(blockers).getByText('One thing to fix first.')).toBeInTheDocument();
    expect(within(blockers).getByRole('link', { name: 'Add Receipts' })).toHaveAttribute(
      'href',
      '/admin/expenses?month=2026-09',
    );

    const payouts = screen.getByText(/waiting on a payout$/).closest('div.flex-col') as HTMLElement;
    expect(payouts.querySelector('[data-toy-icon="empty-states/nothing-coming-up"]')).not.toBeNull();
    expect(within(payouts).getByRole('link', { name: 'Enter Payouts' })).toHaveAttribute(
      'href',
      '/admin/bookings?month=2026-09',
    );
    // The blue primary button, like the page's other calls to action.
    expect(within(payouts).getByRole('link', { name: 'Enter Payouts' })).toHaveClass('btn-primary');

    expect(screen.getByText('Owner’s Gross Revenue. Cleaning Fee Subtracted')).toBeInTheDocument();
    // Section headers carry no icons; the net is on white, outlined in blue.
    for (const h of screen.getAllByRole('heading', { level: 2 })) {
      expect(h.closest('header')?.querySelector('[data-toy-icon]') ?? null).toBeNull();
    }
    const net = document.querySelector('[data-net]')!;
    expect(net).toHaveClass('border-primary', 'bg-surface', 'text-ink');
    expect(net).not.toHaveClass('bg-primary');
    expect(screen.getByText('1 of 3 steps done')).toBeInTheDocument();
    expect(screen.getByText('Next: Finalized')).toBeInTheDocument();
  });

  it('asks for confirmation before finalizing with a payout still pending, then celebrates', async () => {
    const pending: Statement = {
      ...CEDAR_DRAFT,
      pendingPayouts: [
        {
          bookingId: 'b6',
          checkInDate: '2026-09-29',
          checkOutDate: '2026-09-30',
          channel: 'AIRBNB',
          guestName: 'Late',
        },
      ],
    };
    const { api, post } = detailApi(
      pending,
      vi.fn(() => ok(CEDAR_FINALIZED)),
    );
    renderWith(api, <StatementDetail statementId="s-cedar" />);
    await userEvent.click(await screen.findByRole('button', { name: 'Finalize' }));
    const dialog = await screen.findByRole('dialog');
    const confirm = within(dialog).getByRole('button', { name: 'Finalize Statement' });
    expect(confirm).toBeDisabled();
    await userEvent.click(within(dialog).getByRole('checkbox'));
    await userEvent.click(confirm);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/v1/statements/{id}/finalize', {
        params: { path: { id: 's-cedar' } },
        body: { confirmPendingPayouts: true },
      }),
    );
    expect(await screen.findByText('September 2026 is finalized for Cedar Cabin')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Release Payout' })).toBeEnabled();
  });

  it('deletes a draft after asking, and goes back to the month', async () => {
    const DELETE = vi.fn(() => ok(undefined));
    const { api } = detailApi(SEASIDE_DRAFT);
    renderWith({ ...api, DELETE } as unknown as Partial<ApiClient>, <StatementDetail statementId="s-seaside" />);
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Draft' }));
    const dialog = await screen.findByRole('dialog', { name: /^Delete the .+ Draft\?$/ });
    expect(within(dialog).getByText(/goes back to not started/)).toBeInTheDocument();
    expect(DELETE).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete Draft' }));
    expect(DELETE).toHaveBeenCalledWith('/v1/statements/{id}', { params: { path: { id: 's-seaside' } } });
    // Back on the month's list.
    expect(await screen.findByText('Elsewhere')).toBeInTheDocument();
  });

  it('keeps a draft that holds adjustments, and offers no Delete once finalized', async () => {
    const DELETE = vi.fn();
    const { api } = detailApi(CEDAR_DRAFT);
    renderWith({ ...api, DELETE } as unknown as Partial<ApiClient>, <StatementDetail statementId="s-cedar" />);
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Draft' }));
    const dialog = await screen.findByRole('dialog', { name: 'This Draft Can’t Be Deleted' });
    expect(within(dialog).getByText(/Adjustments are kept on record/)).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Delete Draft' })).not.toBeInTheDocument();
    expect(DELETE).not.toHaveBeenCalled();
  });

  it('has no Delete on a finalized statement', async () => {
    const { api } = detailApi(CEDAR_FINALIZED);
    renderWith(api, <StatementDetail statementId="s-cedar" />);
    await screen.findByRole('button', { name: 'Release Payout' });
    expect(screen.queryByRole('button', { name: 'Delete Draft' })).not.toBeInTheDocument();
  });

  it('releases with the payment date and reference', async () => {
    const { api, post } = detailApi(
      CEDAR_FINALIZED,
      vi.fn(() => ok(CEDAR_RELEASED)),
    );
    renderWith(api, <StatementDetail statementId="s-cedar" />);
    await userEvent.click(await screen.findByRole('button', { name: 'Release Payout' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/Payment Reference/), 'ETF-88412');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Release Payout' }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0]![1]).toMatchObject({ body: { paymentReference: 'ETF-88412' } });
    expect(await screen.findByText(/Released\. The PDF is stored/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Statement PDF' })).toBeInTheDocument();
  });

  it('sends a charge to the owner as a negative adjustment, with its reason', async () => {
    const { api, post } = detailApi(CEDAR_DRAFT);
    renderWith(api, <StatementDetail statementId="s-cedar" />);
    await userEvent.click(await screen.findByRole('button', { name: 'Add Adjustment' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('radio', { name: /Charge the owner/ }));
    await userEvent.type(within(dialog).getByLabelText(/Amount/), '25.40');
    await userEvent.type(within(dialog).getByLabelText(/Reason/), 'Missed receipt from August');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add Adjustment' }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/v1/statements/{id}/adjustments', {
        params: { path: { id: 's-cedar' } },
        body: { amountCents: -2_540, reason: 'Missed receipt from August', correctsStatementId: null },
      }),
    );
  });

  it('shows the per-night split of a stay crossing a month end, and voided adjustments struck through', async () => {
    const { api } = detailApi(CEDAR_FINALIZED);
    renderWith(api, <StatementDetail statementId="s-cedar" />);
    expect(await screen.findByText(/2 of 4 nights in September/)).toBeInTheDocument();
    expect(screen.getByText('of $1,280.00 for the stay')).toBeInTheDocument();
    expect(screen.getByText('Voided: Entered twice')).toBeInTheDocument();
    // Final: no new adjustments here, only a correction on next month's statement.
    expect(screen.queryByRole('button', { name: 'Add Adjustment' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Add a Correction Next Month/ })).toBeInTheDocument();
  });
});
