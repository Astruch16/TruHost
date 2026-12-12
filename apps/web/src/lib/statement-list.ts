import { monthLabel } from './months';

/**
 * Organising the owner's statements list: sort by month, by net revenue, by property or month by month, and narrow
 * to a year or a month of the year. Display only: the figures are the API's, never recomputed.
 */
export type StatementSort = 'newest' | 'oldest' | 'highest' | 'lowest' | 'property' | 'month';

export const STATEMENT_SORTS: { key: StatementSort; label: string }[] = [
  { key: 'newest', label: 'Newest' },
  { key: 'oldest', label: 'Oldest' },
  { key: 'highest', label: 'Highest' },
  { key: 'lowest', label: 'Lowest' },
  { key: 'property', label: 'By Property' },
  { key: 'month', label: 'By Month' },
];

interface Listed {
  month: string; // YYYY-MM
  netCents: number;
  property: { name: string };
}

/** Narrows to a year ("2026") and a month of the year ("09"); empty strings mean all. */
export function filterStatements<T extends Listed>(items: readonly T[], year: string, month: string): T[] {
  return items.filter((s) => (!year || s.month.startsWith(`${year}-`)) && (!month || s.month.endsWith(`-${month}`)));
}

/**
 * Sorts a copy. By property: A to Z, each newest first. By month: newest first, each month's properties A to Z (as
 * newest). Ties (same month, or same amount) fall back to the newer month, then the property's name.
 */
export function sortStatements<T extends Listed>(items: readonly T[], sort: StatementSort): T[] {
  const byMonth = (a: T, b: T) => b.month.localeCompare(a.month) || a.property.name.localeCompare(b.property.name);
  return [...items].sort((a, b) => {
    switch (sort) {
      case 'newest':
      case 'month':
        return byMonth(a, b);
      case 'property':
        return a.property.name.localeCompare(b.property.name) || b.month.localeCompare(a.month);
      case 'oldest':
        return a.month.localeCompare(b.month) || a.property.name.localeCompare(b.property.name);
      case 'highest':
        return b.netCents - a.netCents || byMonth(a, b);
      case 'lowest':
        return a.netCents - b.netCents || byMonth(a, b);
    }
  });
}

/** The years with a statement, newest first, and the months of the year that have one, January first. */
export function statementPeriods(items: readonly Listed[]): { years: string[]; months: string[] } {
  const years = [...new Set(items.map((s) => s.month.slice(0, 4)))].sort().reverse();
  const months = [...new Set(items.map((s) => s.month.slice(5, 7)))].sort();
  return { years, months };
}

/** A run of the sorted list under one heading: a year, a property or a month. */
export interface StatementGroup<T> {
  key: string;
  label: string;
  items: T[];
}

/**
 * The sorted list's headings: under each property (by property), each month (by month), or each year when sorting
 * newest or oldest across more than one year (`years`: false once a year is chosen). Highest and lowest are one run.
 */
export function groupStatements<T extends Listed>(
  items: readonly T[],
  sort: StatementSort,
  years: boolean,
): StatementGroup<T>[] {
  const by = (keyOf: (s: T) => string, labelOf: (s: T) => string) => {
    const groups: StatementGroup<T>[] = [];
    for (const s of items) {
      const key = keyOf(s);
      const last = groups.at(-1);
      if (last?.key === key) last.items.push(s);
      else groups.push({ key, label: labelOf(s), items: [s] });
    }
    return groups;
  };
  if (sort === 'property')
    return by(
      (s) => s.property.name,
      (s) => s.property.name,
    );
  if (sort === 'month')
    return by(
      (s) => s.month,
      (s) => monthLabel(s.month),
    );
  if ((sort === 'newest' || sort === 'oldest') && years) {
    return by(
      (s) => s.month.slice(0, 4),
      (s) => s.month.slice(0, 4),
    );
  }
  return [{ key: 'all', label: '', items: [...items] }];
}
