import { describe, expect, it } from 'vitest';
import {
  supplyName,
  URGENCY_LABELS,
  checkedAgo,
  groupByCategory,
  inCategories,
  organizeSupplies,
  restockFirst,
  groupByProperty,
  restockSummary,
  urgencyCounts,
  latestCheck,
  levelText,
  restockCount,
  suggestedSupplies,
  suppliesSummary,
  matchesSupplyFilter,
  supplyFilterCounts,
} from './supplies';

describe('supplies helpers', () => {
  it.each([
    [null, 'Not checked yet'],
    [100, 'Full'],
    [75, '¾ left'],
    [50, '½ left'],
    [25, '¼ left'],
    [60, '60% left'],
    [0, 'Empty'],
  ])('describes %s as “%s”', (pct, text) => {
    expect(levelText(pct)).toBe(text);
  });

  it('groups by category in a fixed order, keeping each group’s order', () => {
    const groups = groupByCategory([
      { id: 'a', category: 'KITCHEN', position: 1 },
      { id: 'b', category: 'BATHROOM', position: 3 },
      { id: 'c', category: 'KITCHEN', position: 0 },
      { id: 'd', category: 'OTHER', position: 2 },
    ] as const);
    expect(groups.map((g) => [g.label, g.items.map((i) => i.id)])).toEqual([
      ['Bathroom', ['b']],
      ['Kitchen', ['c', 'a']],
      ['Other', ['d']],
    ]);
  });

  it('groups by category without changing the order it was given (the restock list, most urgent first)', () => {
    const groups = inCategories([
      { id: 'kitchen-out', category: 'KITCHEN', position: 5 },
      { id: 'bath-low', category: 'BATHROOM', position: 9 },
      { id: 'kitchen-soon', category: 'KITCHEN', position: 1 },
      { id: 'bath-soon', category: 'BATHROOM', position: 2 },
    ] as const);
    expect(groups.map((g) => [g.category, g.items.map((i) => i.id)])).toEqual([
      ['BATHROOM', ['bath-low', 'bath-soon']],
      ['KITCHEN', ['kitchen-out', 'kitchen-soon']],
    ]);
  });

  it('puts what needs restocking first for owners, then everything else, each in category order', () => {
    const items = [
      { id: 'kitchen-ok', category: 'KITCHEN', position: 0, state: 'OK' },
      { id: 'bath-ok', category: 'BATHROOM', position: 1, state: 'OK' },
      { id: 'laundry-low', category: 'LAUNDRY', position: 2, state: 'LOW' },
      { id: 'kitchen-out', category: 'KITCHEN', position: 3, state: 'OUT' },
      { id: 'bath-low', category: 'BATHROOM', position: 4, state: 'LOW' },
      { id: 'other-unknown', category: 'OTHER', position: 5, state: 'UNKNOWN' },
    ] as const;
    expect(restockFirst(items).map((i) => i.id)).toEqual([
      'kitchen-out',
      'bath-low',
      'laundry-low',
      'bath-ok',
      'kitchen-ok',
      'other-unknown',
    ]);
  });

  it('organises the owner’s supplies: restock first, by area, lowest first or A–Z', () => {
    const items = [
      { id: 'tp', name: 'Toilet paper', category: 'BATHROOM', position: 0, state: 'OK', levelPct: 100 },
      { id: 'cp', name: 'Coffee pods', category: 'KITCHEN', position: 1, state: 'OK', levelPct: 50 },
      { id: 'sh', name: 'Shampoo', category: 'BATHROOM', position: 1, state: 'LOW', levelPct: 25 },
      { id: 'ds', name: 'Dish soap', category: 'KITCHEN', position: 0, state: 'UNKNOWN', levelPct: null },
    ] as const;
    const ids = (sort: Parameters<typeof organizeSupplies>[1]) =>
      organizeSupplies(items, sort).map((g) => [g.label, g.items.map((i) => i.id)]);
    expect(ids('RESTOCK')).toEqual([[null, ['sh', 'tp', 'ds', 'cp']]]);
    expect(ids('AREA')).toEqual([
      ['Bathroom', ['tp', 'sh']],
      ['Kitchen', ['ds', 'cp']],
    ]);
    // Never checked goes last.
    expect(ids('LEVEL')).toEqual([[null, ['sh', 'cp', 'tp', 'ds']]]);
    expect(ids('NAME')).toEqual([[null, ['cp', 'ds', 'sh', 'tp']]]);
  });

  it('counts what needs restocking and sums it up', () => {
    const states = (...s: string[]) => s.map((state) => ({ state }) as { state: 'OK' | 'LOW' | 'OUT' | 'UNKNOWN' });
    expect(restockCount(states('OK', 'LOW', 'OUT', 'UNKNOWN'))).toBe(2);
    expect(suppliesSummary(states('OK', 'LOW', 'OUT'))).toBe('2 to restock');
    expect(suppliesSummary(states('OK', 'UNKNOWN'))).toBe('All stocked');
    expect(suppliesSummary(states('UNKNOWN', 'UNKNOWN'))).toBe('Not checked yet');
  });

  it('suggests common supplies the property doesn’t track yet', () => {
    const names = suggestedSupplies([{ name: 'toilet PAPER' }]).map((s) => s.name);
    expect(names).not.toContain('Toilet paper');
    expect(names).toContain('Coffee pods');
  });
});

describe('checkedAgo', () => {
  const now = new Date('2026-10-13T18:00:00Z');
  const ago = (ms: number) => new Date(now.getTime() - ms);
  it.each([
    [30_000, 'Checked just now'],
    [5 * 60_000, 'Checked 5 min ago'],
    [60 * 60_000, 'Checked 1 hour ago'],
    [3 * 3600_000, 'Checked 3 hours ago'],
    [26 * 3600_000, 'Checked 1 day ago'],
    [4 * 86_400_000, 'Checked 4 days ago'],
  ])('%sms ago reads “%s”', (ms, text) => {
    expect(checkedAgo(ago(ms), now)).toBe(text);
  });
});

describe('restock list helpers', () => {
  const item = (id: string, propertyId: string, urgency: 'OUT' | 'LOW' | 'SOON') => ({
    id,
    urgency,
    property: { id: propertyId, name: propertyId.toUpperCase() },
  });

  it('groups by property in the order given', () => {
    const groups = groupByProperty([item('a', 'p2', 'OUT'), item('b', 'p1', 'LOW'), item('c', 'p2', 'SOON')]);
    expect(groups.map((g) => [g.property.name, g.items.map((i) => i.id)])).toEqual([
      ['P2', ['a', 'c']],
      ['P1', ['b']],
    ]);
  });

  it('sums up what to restock now and soon', () => {
    expect(restockSummary([item('a', 'p', 'OUT'), item('b', 'p', 'LOW'), item('c', 'p', 'SOON')])).toBe(
      '2 to Restock · 1 Running Low',
    );
    expect(restockSummary([item('c', 'p', 'SOON')])).toBe('1 Running Low');
    expect(restockSummary([])).toBe('');
  });

  it('counts what’s out, running low and low soon', () => {
    expect(urgencyCounts([item('a', 'p', 'OUT'), item('b', 'p', 'LOW'), item('c', 'p', 'LOW')])).toEqual({
      OUT: 1,
      LOW: 2,
      SOON: 0,
    });
    expect(urgencyCounts([])).toEqual({ OUT: 0, LOW: 0, SOON: 0 });
  });

  it('finds the latest check among items, if any was checked', () => {
    expect(
      latestCheck([
        { lastCheckedAt: '2026-10-12T10:00:00.000Z' },
        { lastCheckedAt: null },
        { lastCheckedAt: '2026-10-13T09:00:00.000Z' },
      ]),
    ).toBe('2026-10-13T09:00:00.000Z');
    expect(latestCheck([{ lastCheckedAt: null }])).toBeNull();
  });
});

describe('supply filters', () => {
  const states = ['OUT', 'LOW', 'OK', 'OK', 'UNKNOWN'] as const;
  it('counts what each filter would show (to restock is low or out)', () => {
    expect(supplyFilterCounts(states.map((state) => ({ state })))).toEqual({ ALL: 5, RESTOCK: 2, OK: 2, UNKNOWN: 1 });
  });
  it.each([
    ['ALL', ['OUT', 'LOW', 'OK', 'UNKNOWN']],
    ['RESTOCK', ['OUT', 'LOW']],
    ['OK', ['OK']],
    ['UNKNOWN', ['UNKNOWN']],
  ] as const)('%s shows %j', (filter, shown) => {
    expect(
      (['OUT', 'LOW', 'OK', 'UNKNOWN'] as const).filter((state) => matchesSupplyFilter({ state }, filter)),
    ).toEqual(shown);
  });
});

describe('supply names and groups', () => {
  it('shows a name in Title Case whatever case it was entered in', () => {
    expect(supplyName('Laundry detergent')).toBe('Laundry Detergent');
    expect(supplyName('paper towels')).toBe('Paper Towels');
    expect(supplyName('Salt and pepper')).toBe('Salt and Pepper');
    expect(supplyName('Shampoo')).toBe('Shampoo');
  });

  it('names each restock group once: out, low (at its restock point), running low (close to it)', () => {
    expect(URGENCY_LABELS).toEqual({ OUT: 'Out', LOW: 'Low', SOON: 'Running Low' });
  });
});
