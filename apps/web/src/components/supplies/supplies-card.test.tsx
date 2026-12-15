import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ApiClient } from '@truhost/api-client';
import type { SupplyCategory } from '@truhost/shared';
import { ApiContext } from '../../lib/api-context';
import { SuppliesCard } from './supplies-card';

const supply = (id: string, name: string, category: SupplyCategory, position: number) => ({
  id,
  propertyId: 'p1',
  name,
  category,
  thresholdPct: 25,
  position,
  levelPct: 50,
  state: 'OK',
  lastCheckedAt: null,
  archivedAt: null,
});

function renderCard(
  mode: 'report' | 'view' | 'manage',
  items: unknown[] = [
    supply('a', 'Toilet paper', 'BATHROOM', 0),
    supply('b', 'Shampoo', 'BATHROOM', 1),
    supply('c', 'Dish soap', 'KITCHEN', 0),
  ],
) {
  const api = {
    GET: () => Promise.resolve({ data: { items }, response: new Response(null, { status: 200 }) }),
  } as unknown as ApiClient;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <ApiContext.Provider value={api}>
      <QueryClientProvider client={client}>
        <SuppliesCard propertyId="p1" mode={mode} />
      </QueryClientProvider>
    </ApiContext.Provider>,
  );
}

describe('SuppliesCard areas', () => {
  it('heads each area with its icon, name and count, a thin line between areas', async () => {
    renderCard('report');
    const bathroom = await screen.findByRole('region', { name: 'Bathroom' });
    const kitchen = screen.getByRole('region', { name: 'Kitchen' });
    expect(within(bathroom).getByRole('heading', { level: 3 })).toHaveTextContent('Bathroom 2 items');
    expect(within(kitchen).getByRole('heading', { level: 3 })).toHaveTextContent('Kitchen 1 item');
    expect(
      within(bathroom)
        .getByRole('heading', { level: 3 })
        .querySelector('[data-toy-icon="rooms/bathroom"] img[aria-hidden]'),
    ).not.toBeNull();
    expect(
      within(kitchen).getByRole('heading', { level: 3 }).querySelector('[data-toy-icon="rooms/kitchen"]'),
    ).not.toBeNull();
    // The line sits above every area but the first.
    expect(bathroom).toHaveClass('first-of-type:border-t-0');
    expect(kitchen).toHaveClass('border-t', 'border-line-soft');
    expect(bathroom.previousElementSibling?.tagName).not.toBe('SECTION');
    expect(kitchen.previousElementSibling).toBe(bathroom);
  });

  it('shows owners one list, with no area headings', async () => {
    renderCard('view');
    expect(await screen.findByRole('region', { name: 'Supplies' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 3 })).not.toBeInTheDocument();
  });

  it('lets owners filter by state and sort: by area, lowest first, A–Z', async () => {
    renderCard('view', [
      supply('a', 'Toilet paper', 'BATHROOM', 0),
      { ...supply('b', 'Shampoo', 'BATHROOM', 1), state: 'LOW', levelPct: 25 },
      { ...supply('c', 'Dish soap', 'KITCHEN', 0), levelPct: 75 },
    ]);
    await screen.findByRole('region', { name: 'Supplies' });
    // Each tile's name opens its history ("Shampoo: history"), in the order shown.
    const order = () =>
      screen
        .getAllByRole('button', { name: /: history$/ })
        .map((b) => b.getAttribute('aria-label')!.replace(': history', ''));
    // Restock first to begin with.
    expect(order()).toEqual(['Shampoo', 'Toilet paper', 'Dish soap']);

    await userEvent.click(screen.getByRole('button', { name: /To Restock/ }));
    expect(order()).toEqual(['Shampoo']);
    await userEvent.click(screen.getByRole('button', { name: /^All/ }));

    const sortBy = async (label: string) => {
      await userEvent.click(screen.getByRole('combobox', { name: 'Sort supplies' }));
      await userEvent.click(await screen.findByRole('option', { name: label }));
    };
    await sortBy('Lowest First');
    expect(order()).toEqual(['Shampoo', 'Toilet paper', 'Dish soap']);
    await sortBy('A–Z');
    expect(order()).toEqual(['Dish soap', 'Shampoo', 'Toilet paper']);
    await sortBy('By Area');
    expect(screen.getByRole('region', { name: 'Bathroom' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Kitchen' })).toBeInTheDocument();
  });
});

describe('SuppliesCard for admins (manage)', () => {
  const items = [
    { ...supply('a', 'Toilet paper', 'BATHROOM', 0), state: 'OUT', levelPct: 0 },
    { ...supply('b', 'Shampoo', 'BATHROOM', 1), state: 'LOW', levelPct: 25 },
    supply('c', 'Dish soap', 'KITCHEN', 0),
    { ...supply('d', 'Sponges', 'KITCHEN', 1), state: 'UNKNOWN', levelPct: null },
  ];

  it('filters by state, with counts, and keeps each area in its own panel', async () => {
    renderCard('manage', items);
    const filter = await screen.findByRole('group', { name: 'Show supplies' });
    const option = (name: RegExp) => within(filter).getByRole('button', { name });
    expect(option(/^All/)).toHaveTextContent('All 4');
    expect(option(/^To Restock/)).toHaveTextContent('To Restock 2');
    expect(option(/^Stocked/)).toHaveTextContent('Stocked 1');
    expect(option(/^Not Checked/)).toHaveTextContent('Not Checked 1');
    expect(option(/^All/)).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('region', { name: 'Bathroom' })).toHaveClass('rounded-inner', 'ring-1');

    await userEvent.click(option(/^To Restock/));
    expect(screen.getByRole('button', { name: 'Toilet paper: history' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Shampoo: history' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Dish soap: history' })).not.toBeInTheDocument();
    // An area with nothing to show is left out.
    expect(screen.queryByRole('region', { name: 'Kitchen' })).not.toBeInTheDocument();

    await userEvent.click(option(/^Not Checked/));
    expect(screen.getByRole('button', { name: 'Sponges: history' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Bathroom' })).not.toBeInTheDocument();
  });

  it('says so when a filter matches nothing', async () => {
    renderCard('manage', [supply('c', 'Dish soap', 'KITCHEN', 0)]);
    await userEvent.click(
      within(await screen.findByRole('group', { name: 'Show supplies' })).getByRole('button', { name: /^To Restock/ }),
    );
    expect(screen.getByText('Nothing needs restocking.')).toBeInTheDocument();
  });

  it('has no filter for cleaners or owners', async () => {
    renderCard('report');
    await screen.findByRole('region', { name: 'Bathroom' });
    expect(screen.queryByRole('group', { name: 'Show supplies' })).not.toBeInTheDocument();
  });
});

describe('SuppliesCard level picker', () => {
  it('lifts an option under the pointer and presses it in on a tap, gently under reduced motion', async () => {
    renderCard('report');
    const half = await screen.findByRole('button', { name: 'Toilet paper: Half' });
    const full = screen.getByRole('button', { name: 'Toilet paper: Full' });
    // Toilet paper is at ½: the chosen option sits on the sliding pill, so only the others get the hover pill.
    expect(half).toHaveAttribute('aria-pressed', 'true');
    expect(full).toHaveClass('enabled:hover:bg-surface/70', 'enabled:hover:text-ink', 'enabled:active:scale-95');
    expect(half).not.toHaveClass('enabled:hover:bg-surface/70');
    expect(half).toHaveClass('enabled:active:scale-95', 'motion-reduce:enabled:active:scale-100');
    const label = full.querySelector('span');
    expect(label).toHaveTextContent('Full');
    expect(label).toHaveClass('group-enabled:group-hover:scale-110', 'motion-reduce:transition-none');
  });
});

describe('SuppliesCard tile borders', () => {
  it('borders each tile in its status colour, the same width all round, with no strip down the side', async () => {
    renderCard('manage', [
      supply('a', 'Toilet paper', 'BATHROOM', 0),
      { ...supply('b', 'Shampoo', 'BATHROOM', 1), state: 'LOW', levelPct: 25 },
      { ...supply('c', 'Dish soap', 'KITCHEN', 0), state: 'OUT', levelPct: 0 },
      { ...supply('d', 'Sponges', 'KITCHEN', 1), state: 'UNKNOWN', levelPct: null },
    ]);
    const tile = async (name: string) =>
      (await screen.findByRole('button', { name: `${name}: history` })).closest('li')!;
    const expected = [
      ['Toilet paper', 'ring-sky-mid'],
      ['Shampoo', 'ring-amber-mid'],
      ['Dish soap', 'ring-rose-mid'],
      ['Sponges', 'ring-line'],
    ] as const;
    for (const [name, ring] of expected) {
      const li = await tile(name);
      expect(li).toHaveClass('ring-1', ring);
      expect(li).not.toHaveClass('pl-5');
      expect(li.querySelector(':scope > span[aria-hidden]')).toBeNull();
    }
  });
});

describe('SuppliesCard areas fold away (manage)', () => {
  const items = [
    { ...supply('a', 'Toilet paper', 'BATHROOM', 0), state: 'OUT', levelPct: 0 },
    { ...supply('b', 'Shampoo', 'BATHROOM', 1), state: 'LOW', levelPct: 25 },
    supply('c', 'Dish soap', 'KITCHEN', 0),
  ];

  it('folds an area from its heading, keeping its out and low counts in view', async () => {
    renderCard('manage', items);
    const bathroom = await screen.findByRole('region', { name: 'Bathroom' });
    const toggle = within(bathroom).getByRole('button', { name: /^Bathroom/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(toggle).toHaveTextContent('Bathroom2 items1 Out1 Running Low');
    // Room above the tiles, so their borders aren't clipped while the panel glides open.
    expect(document.getElementById(toggle.getAttribute('aria-controls')!)).toHaveClass('pt-1', 'px-3', 'pb-3');
    expect(within(bathroom).getByRole('button', { name: 'Toilet paper: history' })).toBeInTheDocument();

    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(within(bathroom).queryByRole('button', { name: 'Toilet paper: history' })).not.toBeInTheDocument();
    // Other areas stay open.
    expect(screen.getByRole('button', { name: 'Dish soap: history' })).toBeInTheDocument();

    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(within(bathroom).getByRole('button', { name: 'Toilet paper: history' })).toBeInTheDocument();
  });

  it('makes Add a Supply the blue button and Collapse All a standard one', async () => {
    renderCard('manage', items);
    expect(await screen.findByRole('button', { name: 'Add a Supply' })).toHaveClass('btn-primary');
    const collapse = screen.getByRole('button', { name: 'Collapse All' });
    expect(collapse).not.toHaveClass('btn-primary');
    expect(collapse).toHaveClass('border');
  });

  it('collapses and expands every area at once', async () => {
    renderCard('manage', items);
    await userEvent.click(await screen.findByRole('button', { name: 'Collapse All' }));
    for (const area of ['Bathroom', 'Kitchen']) {
      expect(
        within(screen.getByRole('region', { name: area })).getByRole('button', { name: new RegExp(`^${area}`) }),
      ).toHaveAttribute('aria-expanded', 'false');
    }
    expect(screen.queryByRole('button', { name: 'Dish soap: history' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Expand All' }));
    expect(screen.getByRole('button', { name: 'Dish soap: history' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Collapse All' })).toBeInTheDocument();
  });

  it('keeps the cleaner’s areas open, with plain headings', async () => {
    renderCard('report');
    const bathroom = await screen.findByRole('region', { name: 'Bathroom' });
    expect(within(bathroom).queryByRole('button', { name: /^Bathroom/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Collapse All' })).not.toBeInTheDocument();
  });
});
