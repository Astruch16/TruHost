import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router';
import type { ApiClient } from '@truhost/api-client';
import type { RestockItem } from '@truhost/shared';
import { ApiContext } from '../../lib/api-context';
import { RestockList } from './restock-list';
import { RestockSummary } from './restock-summary';

const item = (
  id: string,
  property: 'p1' | 'p2',
  name: string,
  levelPct: number,
  urgency: RestockItem['urgency'],
  category: RestockItem['category'] = 'OTHER',
) =>
  ({
    id,
    propertyId: property,
    property: { id: property, name: property === 'p1' ? 'Petersburg Retreat' : 'Cedar Cabin' },
    name,
    category,
    thresholdPct: 25,
    position: 0,
    levelPct,
    state: levelPct === 0 ? 'OUT' : levelPct <= 25 ? 'LOW' : 'OK',
    lastCheckedAt: null,
    archivedAt: null,
    urgency,
  }) as RestockItem;

const ITEMS = [
  item('a', 'p1', 'Coffee pods', 0, 'OUT', 'KITCHEN'),
  item('b', 'p2', 'Conditioner', 0, 'OUT', 'BATHROOM'),
  item('c', 'p1', 'Hand soap', 25, 'LOW', 'BATHROOM'),
  item('d', 'p1', 'Shampoo', 50, 'SOON', 'BATHROOM'),
];

async function renderPage() {
  const POST = vi.fn(() => Promise.resolve({ data: { items: [] }, response: new Response(null, { status: 201 }) }));
  const api = { POST } as unknown as ApiClient;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createRouter({
    routeTree: createRootRoute({
      component: () => (
        <ApiContext.Provider value={api}>
          <QueryClientProvider client={client}>
            <RestockSummary items={ITEMS} />
            <RestockList
              items={ITEMS}
              properties={[
                { id: 'p2', city: 'Hope', province: 'BC', coverPhoto: null },
                { id: 'p1', city: 'Chilliwack', province: 'BC', coverPhoto: null },
              ]}
            />
          </QueryClientProvider>
        </ApiContext.Provider>
      ),
    }),
    history: createMemoryHistory({ initialEntries: ['/admin/supplies'] }),
  });
  render(<RouterProvider router={router} />);
  await screen.findByRole('button', { name: /Petersburg Retreat/ });
  return POST;
}

/** Petersburg Retreat's card. */
const card1 = () => document.querySelector<HTMLElement>('[data-property="p1"]')!;

describe('supplies page', () => {
  it('counts what’s out, running low and low soon', async () => {
    await renderPage();
    const tile = (label: string) => screen.getByRole('heading', { name: label, level: 3 }).closest('section')!;
    expect(within(tile('Out')).getByText('2')).toBeInTheDocument();
    expect(within(tile('Out')).getByText('Across 2 properties')).toBeInTheDocument();
    expect(within(tile('Running Low')).getByText('1')).toBeInTheDocument();
    expect(within(tile('Low Soon')).getByText('1')).toBeInTheDocument();
  });

  it('shows each item behind a mark when it is hovered: its name, property, level and restock point', async () => {
    await renderPage();
    const tile = (label: string) => screen.getByRole('heading', { name: label, level: 3 }).closest('section')!;
    const tips = (label: string) =>
      [...tile(label).querySelectorAll('[data-tip]')].map((t) =>
        [...t.children].map((line) => line.textContent).join(' | '),
      );
    // One filled mark, with a tip, per item; the rest of the strip says nothing.
    expect(tile('Out').querySelectorAll('[data-mark]')).toHaveLength(2);
    expect(tips('Out')).toEqual([
      'Coffee pods | Petersburg Retreat | Empty · restock at 25%',
      'Conditioner | Cedar Cabin | Empty · restock at 25%',
    ]);
    expect(tips('Running Low')).toEqual(['Hand soap | Petersburg Retreat | ¼ left · restock at 25%']);
    expect(tips('Low Soon')).toEqual(['Shampoo | Petersburg Retreat | ½ left · restock at 25%']);
  });

  it('says when an item was last checked, and lets the last mark stand for the items that don’t fit', () => {
    const checked = { ...item('z', 'p1', 'Dish soap', 0, 'OUT'), lastCheckedAt: new Date().toISOString() };
    const many = Array.from({ length: 30 }, (_, i) => item(`m${i}`, 'p2', `Item ${i + 1}`, 0, 'OUT'));
    const { container } = render(<RestockSummary items={[checked, ...many]} />);
    const out = container.querySelector('section')!;
    const tips = [...out.querySelectorAll('[data-tip]')].map((t) =>
      [...t.children].map((line) => line.textContent).join(' | '),
    );
    // 31 items on a strip of 24: 23 marks of their own, and the last for the other 8.
    expect(tips).toHaveLength(24);
    expect(tips[0]).toBe('Dish soap | Petersburg Retreat | Empty · restock at 25% | Checked just now');
    expect(tips[23]).toBe(
      '8 more | Item 23, Cedar Cabin | Item 24, Cedar Cabin | Item 25, Cedar Cabin | Item 26, Cedar Cabin | Item 27, Cedar Cabin | and 3 more',
    );
  });

  it('gives each property a card headed by its name, town and counts, with a link to all its supplies', async () => {
    await renderPage();
    const toggle = screen.getByRole('button', { name: /Petersburg Retreat/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(toggle).toHaveTextContent('Chilliwack, BC');
    expect(toggle).toHaveTextContent('1 out1 running low1 low soon');
    const card = card1();
    expect(within(card).getAllByRole('listitem')).toHaveLength(3);
    expect(within(card).getByRole('link', { name: /All Supplies at Petersburg Retreat/ })).toHaveAttribute(
      'href',
      '/admin/properties/p1',
    );
  });

  it('closes a card from its header, which still says what it holds', async () => {
    await renderPage();
    const toggle = screen.getByRole('button', { name: /Petersburg Retreat/ });
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(within(card1()).queryAllByRole('listitem')).toHaveLength(0);
    expect(toggle).toHaveTextContent('1 out1 running low1 low soon');
    await userEvent.click(toggle);
    expect(within(card1()).getAllByRole('listitem')).toHaveLength(3);
  });

  it('collapses and expands every card at once', async () => {
    await renderPage();
    await userEvent.click(screen.getByRole('button', { name: 'Collapse All' }));
    for (const name of [/Petersburg Retreat/, /Cedar Cabin/]) {
      expect(screen.getByRole('button', { name })).toHaveAttribute('aria-expanded', 'false');
    }
    await userEvent.click(screen.getByRole('button', { name: 'Expand All' }));
    for (const name of [/Petersburg Retreat/, /Cedar Cabin/]) {
      expect(screen.getByRole('button', { name })).toHaveAttribute('aria-expanded', 'true');
    }
  });

  it('narrows the list to what’s out, running low or low soon', async () => {
    await renderPage();
    const show = screen.getByRole('group', { name: 'Show' });
    await userEvent.click(within(show).getByRole('button', { name: /^Running Low/ }));
    // Only Petersburg Retreat has an item running low, so Cedar Cabin's card goes.
    expect(screen.queryByRole('button', { name: /Cedar Cabin/ })).not.toBeInTheDocument();
    expect(
      within(card1())
        .getAllByRole('meter')
        .map((m) => m.getAttribute('aria-label')),
    ).toEqual(['Hand soap level']);
    await userEvent.click(within(show).getByRole('button', { name: /^Out/ }));
    expect(screen.getByRole('button', { name: /Cedar Cabin/ })).toBeInTheDocument();
    expect(
      within(card1())
        .getAllByRole('meter')
        .map((m) => m.getAttribute('aria-label')),
    ).toEqual(['Coffee pods level']);
  });

  it('sorts each property’s items by area, most urgent first in each', async () => {
    await renderPage();
    const card = card1();
    const areas = within(card)
      .getAllByRole('region')
      .map((area) => [
        area.getAttribute('aria-label'),
        within(area)
          .getAllByRole('meter')
          .map((bar) => bar.getAttribute('aria-label')),
      ]);
    // Kitchen holds the most urgent item, but the areas keep their fixed order.
    expect(areas).toEqual([
      ['Bathroom', ['Hand soap level', 'Shampoo level']],
      ['Kitchen', ['Coffee pods level']],
    ]);
    expect(within(card).getByRole('heading', { name: 'Bathroom 2 items', level: 3 })).toBeInTheDocument();
  });

  it('the round tick marks the item restocked (full)', async () => {
    const POST = await renderPage();
    // The list's tile, not the hover tip on the summary strip.
    const tile = screen
      .getAllByText('Hand soap')
      .map((el) => el.closest('li'))
      .find(Boolean)!;
    const tick = within(tile).getByRole('button', { name: 'Restocked: Hand soap' });
    expect(tick).toHaveClass('rounded-full', 'size-8', 'border-green-deep', 'text-green-deep');
    expect(tick).not.toHaveTextContent('Restocked');
    await userEvent.click(tick);
    expect(POST).toHaveBeenCalledWith('/v1/properties/{id}/supply-statuses', {
      params: { path: { id: 'p1' } },
      body: { readings: [{ supplyItemId: 'c', levelPct: 100, note: null }] },
    });
  });
});
