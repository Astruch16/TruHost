import { describe, expect, it } from 'vitest';
import { changeAmount } from './owner';

describe('changeAmount', () => {
  it.each([
    [14_500, '+$145.00'],
    [-4_510, '−$45.10'],
    [0, 'No Change'],
  ])('%i → %s', (cents, text) => expect(changeAmount(cents)).toBe(text));
});
