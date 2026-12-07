import { describe, expect, it } from 'vitest';
import { clampPage, pageCount, pageNumbers, pageSlice } from './paging';

describe('paging', () => {
  it.each([
    [0, 12, 1],
    [1, 12, 1],
    [12, 12, 1],
    [13, 12, 2],
    [24, 12, 2],
    [25, 12, 3],
  ])('%i items at %i a page is %i page(s)', (total, size, pages) => {
    expect(pageCount(total, size)).toBe(pages);
  });

  it.each([
    [0, 1],
    [-3, 1],
    [2, 2],
    [3, 3],
    [9, 3],
    [Number.NaN, 1],
  ])('page %s of 3 is held to %i', (page, held) => {
    expect(clampPage(page, 30, 12)).toBe(held);
  });

  it('slices a page, and the last page of a list that shrank', () => {
    const items = Array.from({ length: 30 }, (_, i) => i + 1);
    expect(pageSlice(items, 1, 12)).toEqual(items.slice(0, 12));
    expect(pageSlice(items, 3, 12)).toEqual([25, 26, 27, 28, 29, 30]);
    expect(pageSlice(items, 7, 12)).toEqual([25, 26, 27, 28, 29, 30]);
    expect(pageSlice([], 2, 12)).toEqual([]);
  });

  it.each<[number, number, (number | 'gap')[]]>([
    [1, 1, [1]],
    [3, 7, [1, 2, 3, 4, 5, 6, 7]],
    [1, 12, [1, 2, 3, 4, 5, 'gap', 12]],
    [4, 12, [1, 2, 3, 4, 5, 'gap', 12]],
    [5, 12, [1, 'gap', 4, 5, 6, 'gap', 12]],
    [8, 12, [1, 'gap', 7, 8, 9, 'gap', 12]],
    [9, 12, [1, 'gap', 8, 9, 10, 11, 12]],
    [12, 12, [1, 'gap', 8, 9, 10, 11, 12]],
  ])('page %i of %i shows %j', (current, count, shown) => {
    expect(pageNumbers(current, count)).toEqual(shown);
  });
});
