import { describe, expect, it } from 'vitest';
import { expenseFilterCounts, expenseIcon, matchesExpenseFilter } from './expenses';

const row = (bearer: 'OWNER' | 'TRUHOST', missingReceipt = false, voided = false) => ({
  bearer,
  missingReceipt,
  voidedAt: voided ? '2026-10-23T18:00:00.000Z' : null,
});

describe('expense filters', () => {
  const rows = [row('OWNER', true), row('OWNER'), row('TRUHOST'), row('OWNER', true, true)];

  it('counts each filter, keeping voided expenses out of all but All and Voided', () => {
    expect(expenseFilterCounts(rows)).toEqual({ ALL: 4, MISSING: 1, OWNER: 2, TRUHOST: 1, VOIDED: 1 });
  });

  it('shows a voided expense only under All and Voided', () => {
    const voided = row('OWNER', true, true);
    expect(matchesExpenseFilter(voided, 'ALL')).toBe(true);
    expect(matchesExpenseFilter(voided, 'VOIDED')).toBe(true);
    expect(matchesExpenseFilter(voided, 'MISSING')).toBe(false);
    expect(matchesExpenseFilter(voided, 'OWNER')).toBe(false);
  });
});

describe('expenseIcon', () => {
  it('uses the category’s own icon, and a stand-in for Cleaning and Other', () => {
    expect(expenseIcon('SUPPLIES')).toBe('expense-categories/supplies');
    expect(expenseIcon('CLEANING')).toBe('details/cleaning-fee');
    expect(expenseIcon('OTHER')).toBe('empty-states/no-receipts');
  });
});
