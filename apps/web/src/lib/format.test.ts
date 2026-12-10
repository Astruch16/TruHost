import { describe, expect, it } from 'vitest';
import { formatBps, headlineCase, percentToBps } from './format';

describe('percentToBps', () => {
  it.each([
    ['22', 2200],
    ['12.5', 1250],
    ['0.01', 1],
    ['100', 10000],
  ])('%s%% → %i bps', (input, bps) => expect(percentToBps(input)).toBe(bps));

  it.each(['', '101', '22.555', 'x', '-1'])('rejects %j', (input) => expect(percentToBps(input)).toBeNull());
});

describe('formatBps', () => {
  it('formats', () => {
    expect(formatBps(2200)).toBe('22%');
    expect(formatBps(1250)).toBe('12.5%');
  });
});

describe('formatOccupancy', () => {
  it('shows whole percents and handles no availability', async () => {
    const { formatOccupancy } = await import('./format');
    expect(formatOccupancy(5500)).toBe('55%');
    expect(formatOccupancy(968)).toBe('10%'); // 9.68% rounds, not truncates
    expect(formatOccupancy(2333)).toBe('23%');
    expect(formatOccupancy(null)).toBe('—');
  });
});

describe('headlineCase', () => {
  it.each([
    ['This month', 'This Month'],
    ['Year to Date', 'Year to Date'],
    ['Approved, coming up', 'Approved, Coming Up'],
    ['Owner stays & blocks', 'Owner Stays & Blocks'],
    ['Waiting on payout', 'Waiting on Payout'],
    ['Owner-borne', 'Owner-borne'],
    ['TruHost cost', 'TruHost Cost'],
    ['Avg. nightly', 'Avg. Nightly'],
    ['All', 'All'],
  ])('%s → %s', (input, expected) => {
    expect(headlineCase(input)).toBe(expected);
  });
});
