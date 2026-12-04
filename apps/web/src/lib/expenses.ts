import type { ExpenseCategory } from '@truhost/shared';
import type { Expense } from './api-types';
import { CATEGORY_TOY_ICON, type ToyIconName } from './toy-icons';

/** The quick filters above the expenses list, in order. */
export const EXPENSE_FILTERS = ['ALL', 'MISSING', 'OWNER', 'TRUHOST', 'VOIDED'] as const;
export type ExpenseFilter = (typeof EXPENSE_FILTERS)[number];

export const EXPENSE_FILTER_LABELS: Record<ExpenseFilter, string> = {
  ALL: 'All',
  MISSING: 'Missing receipt',
  OWNER: 'Owner-borne',
  TRUHOST: 'TruHost cost',
  VOIDED: 'Voided',
};

type Row = Pick<Expense, 'bearer' | 'missingReceipt' | 'voidedAt'>;

/** Whether an expense belongs under a filter. Voided ones show only under All and Voided. */
export function matchesExpenseFilter(e: Row, filter: ExpenseFilter): boolean {
  const active = e.voidedAt === null;
  switch (filter) {
    case 'ALL':
      return true;
    case 'MISSING':
      return active && e.missingReceipt;
    case 'OWNER':
      return active && e.bearer === 'OWNER';
    case 'TRUHOST':
      return active && e.bearer === 'TRUHOST';
    case 'VOIDED':
      return !active;
  }
}

/** How many expenses each filter would show. */
export function expenseFilterCounts(rows: readonly Row[]): Record<ExpenseFilter, number> {
  return Object.fromEntries(
    EXPENSE_FILTERS.map((f) => [f, rows.filter((e) => matchesExpenseFilter(e, f)).length]),
  ) as Record<ExpenseFilter, number>;
}

/** A category's 3D icon. Cleaning and Other have none of their own, so they borrow the nearest. */
export const expenseIcon = (category: ExpenseCategory): ToyIconName =>
  CATEGORY_TOY_ICON[category] ?? (category === 'CLEANING' ? 'details/cleaning-fee' : 'empty-states/no-receipts');
