import { headlineCase } from './format';
import {
  COMMON_SUPPLIES,
  type RestockItem,
  type RestockUrgency,
  SUPPLY_CATEGORY_LABELS,
  SUPPLY_LEVELS,
  type SupplyCategory,
  type SupplyItem,
  type SupplyState,
} from '@truhost/shared';

/** The one-tap levels a person can report, fullest first. */
export const LEVEL_OPTIONS: readonly { pct: (typeof SUPPLY_LEVELS)[number]; label: string; name: string }[] = [
  { pct: 100, label: 'Full', name: 'Full' },
  { pct: 75, label: '¾', name: 'Three quarters' },
  { pct: 50, label: '½', name: 'Half' },
  { pct: 25, label: '¼', name: 'A quarter' },
  { pct: 0, label: 'Empty', name: 'Empty' },
];

/** The order categories are shown in (bathroom first: it's where most of a walkthrough's supplies are). */
export const CATEGORY_ORDER: readonly SupplyCategory[] = ['BATHROOM', 'KITCHEN', 'LAUNDRY', 'CLEANING', 'OTHER'];

/** "Full", "¾ left", "Empty", "60% left", or "Not checked yet". */
export function levelText(levelPct: number | null): string {
  if (levelPct === null) return 'Not checked yet';
  if (levelPct === 0) return 'Empty';
  if (levelPct === 100) return 'Full';
  const option = LEVEL_OPTIONS.find((o) => o.pct === levelPct);
  return `${option ? option.label : `${levelPct}%`} left`;
}

/**
 * A supply's name as shown: Title Case ("Laundry detergent" → "Laundry Detergent"), whatever case it was entered in.
 * Edit fields keep the name as stored.
 */
export const supplyName = (name: string) => headlineCase(name);

export const STATE_LABELS: Record<SupplyState, string> = {
  UNKNOWN: 'Not checked',
  OK: 'Stocked',
  LOW: 'Low',
  OUT: 'Out',
};

/** Items grouped by category, in CATEGORY_ORDER, each group in the order given. Empty groups are left out. */
export function inCategories<T extends Pick<SupplyItem, 'category'>>(items: readonly T[]) {
  return CATEGORY_ORDER.map((category) => ({
    category,
    label: SUPPLY_CATEGORY_LABELS[category],
    items: items.filter((i) => i.category === category),
  })).filter((g) => g.items.length > 0);
}

/** Items grouped by category, each group in the property's order. */
export function groupByCategory<T extends Pick<SupplyItem, 'category' | 'position'>>(items: readonly T[]) {
  return inCategories([...items].sort((a, b) => a.position - b.position));
}

/**
 * The owner's view: one list, what needs restocking first (out, then running low), then everything else; each part in
 * category order (CATEGORY_ORDER), then the property's order.
 */
export function restockFirst<T extends Pick<SupplyItem, 'category' | 'position' | 'state'>>(items: readonly T[]): T[] {
  const rank = (i: T) => (i.state === 'OUT' ? 0 : i.state === 'LOW' ? 1 : 2);
  return [...items].sort(
    (a, b) =>
      rank(a) - rank(b) ||
      CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) ||
      a.position - b.position,
  );
}

/** How the owner's view orders its supplies. */
export type SupplySort = 'RESTOCK' | 'AREA' | 'LEVEL' | 'NAME';

export const SUPPLY_SORT_LABELS: Record<SupplySort, string> = {
  RESTOCK: 'Restock First',
  AREA: 'By Area',
  LEVEL: 'Lowest First',
  NAME: 'A–Z',
};

/**
 * The owner's supplies, organised: what needs restocking first (one list), by area (a group each, in the property's
 * order), lowest level first (never-checked ones last), or by name.
 */
export function organizeSupplies<T extends Pick<SupplyItem, 'category' | 'position' | 'state' | 'levelPct' | 'name'>>(
  items: readonly T[],
  sort: SupplySort,
): { category: SupplyCategory | 'ALL'; label: string | null; items: T[] }[] {
  if (sort === 'AREA') return groupByCategory(items);
  const byName = (a: T, b: T) => a.name.localeCompare(b.name);
  const list =
    sort === 'RESTOCK'
      ? restockFirst(items)
      : sort === 'LEVEL'
        ? [...items].sort((a, b) => (a.levelPct ?? Infinity) - (b.levelPct ?? Infinity) || byName(a, b))
        : [...items].sort(byName);
  return [{ category: 'ALL', label: null, items: list }];
}

/** How many items need restocking (low or out). */
export const restockCount = (items: readonly Pick<SupplyItem, 'state'>[]) =>
  items.filter((i) => i.state === 'LOW' || i.state === 'OUT').length;

/** One line for a card's header: "2 to restock", "All stocked", "Not checked yet". */
export function suppliesSummary(items: readonly Pick<SupplyItem, 'state'>[]): string {
  const due = restockCount(items);
  if (due > 0) return `${due} to restock`;
  if (items.length > 0 && items.every((i) => i.state === 'UNKNOWN')) return 'Not checked yet';
  return 'All stocked';
}

/** The common list, less what the property already tracks (by name, ignoring case). */
export function suggestedSupplies(existing: readonly { name: string }[]) {
  const taken = new Set(existing.map((i) => i.name.toLowerCase()));
  return COMMON_SUPPLIES.filter((s) => !taken.has(s.name.toLowerCase()));
}

/** "Restock at 25%": the threshold choices an admin can pick from. */
export const THRESHOLD_OPTIONS = [10, 20, 25, 30, 40, 50] as const;

/** "just now", "5 min ago", "3 hours ago", "4 days ago", or "Oct 2" (two weeks on). */
export function since(when: Date, now: Date = new Date()): string {
  const minutes = Math.floor((now.getTime() - when.getTime()) / 60_000);
  if (minutes < 2) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  const days = Math.floor(hours / 24);
  if (days < 14) return `${days} ${days === 1 ? 'day' : 'days'} ago`;
  return when.toLocaleDateString('en-CA', { month: 'short', day: 'numeric' });
}

/** "Checked just now", "Checked 4 days ago", "Checked Oct 2". */
export const checkedAgo = (when: Date, now: Date = new Date()) => `Checked ${since(when, now)}`;

/**
 * Where an item on the restock list stands: out, low (at or below its restock point) or running low (within a quarter
 * of it). Each name means one group wherever it's shown.
 */
export const URGENCY_LABELS: Record<RestockUrgency, string> = { OUT: 'Out', LOW: 'Low', SOON: 'Running Low' };

/** Restock items by property, in the API's order (the property with the most urgent item first). */
export function groupByProperty<T extends Pick<RestockItem, 'property'>>(items: readonly T[]) {
  const groups = new Map<string, { property: T['property']; items: T[] }>();
  for (const item of items) {
    const group = groups.get(item.property.id) ?? { property: item.property, items: [] as T[] };
    group.items.push(item);
    groups.set(item.property.id, group);
  }
  return [...groups.values()];
}

/** "2 to Restock · 1 Running Low", "1 Running Low", or "" for none: out and low items need restocking now. */
export function restockSummary(items: readonly Pick<RestockItem, 'urgency'>[]): string {
  const now = items.filter((i) => i.urgency !== 'SOON').length;
  const soon = items.length - now;
  return [now && `${now} to Restock`, soon && `${soon} ${URGENCY_LABELS.SOON}`].filter(Boolean).join(' · ');
}

/** What the Supplies page shows: everything on the restock list, or only what's out, low or running low. */
export type RestockFilter = 'ALL' | RestockUrgency;

/** How many items are out, low and running low. */
export function urgencyCounts(items: readonly Pick<RestockItem, 'urgency'>[]): Record<RestockUrgency, number> {
  const counts: Record<RestockUrgency, number> = { OUT: 0, LOW: 0, SOON: 0 };
  for (const i of items) counts[i.urgency] += 1;
  return counts;
}

/** The latest time any of the items was checked, or null when none has been. */
export function latestCheck(items: readonly Pick<RestockItem, 'lastCheckedAt'>[]): string | null {
  return items.reduce<string | null>(
    (latest, i) => (i.lastCheckedAt && (!latest || i.lastCheckedAt > latest) ? i.lastCheckedAt : latest),
    null,
  );
}

/** The filter on a property's supplies (admins): everything, what needs restocking, what's stocked, or unchecked. */
export type SupplyFilter = 'ALL' | 'RESTOCK' | 'OK' | 'UNKNOWN';

export const SUPPLY_FILTER_LABELS: Record<SupplyFilter, string> = {
  ALL: 'All',
  RESTOCK: 'To Restock',
  OK: 'Stocked',
  UNKNOWN: 'Not Checked',
};

/** Whether an item shows under a filter. "To restock" is anything low or out. */
export function matchesSupplyFilter(item: Pick<SupplyItem, 'state'>, filter: SupplyFilter): boolean {
  if (filter === 'ALL') return true;
  if (filter === 'RESTOCK') return item.state === 'LOW' || item.state === 'OUT';
  return item.state === filter;
}

/** How many items each filter would show. */
export function supplyFilterCounts(items: readonly Pick<SupplyItem, 'state'>[]): Record<SupplyFilter, number> {
  const counts: Record<SupplyFilter, number> = { ALL: 0, RESTOCK: 0, OK: 0, UNKNOWN: 0 };
  for (const i of items) {
    counts.ALL += 1;
    if (i.state === 'LOW' || i.state === 'OUT') counts.RESTOCK += 1;
    else counts[i.state] += 1;
  }
  return counts;
}
