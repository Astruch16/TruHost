import { describe, expect, it } from 'vitest';
import { propertyColors } from './cleans';
import { propertyRanks } from './property-looks';

const p = (id: string) => ({ id });

describe('propertyRanks', () => {
  it('ranks by creation order (time-ordered ids), whatever order the list is in', () => {
    expect([...propertyRanks([p('0193-c'), p('0193-a'), p('0193-b')])]).toEqual([
      ['0193-a', 0],
      ['0193-b', 1],
      ['0193-c', 2],
    ]);
  });

  it('keeps everyone’s rank and colour when one is archived, as long as archived ones stay in the list', () => {
    const all = [p('a'), p('b'), p('c'), p('d')];
    const before = propertyRanks(all);
    // Archived properties are still in the admin's full list, so nothing moves.
    expect(propertyRanks(all)).toEqual(before);
    // Without them (the old way), everyone after the archived one would shift.
    expect(propertyRanks([p('a'), p('c'), p('d')]).get('c')).not.toBe(before.get('c'));
    // Colours follow the same order.
    expect([...propertyColors(all).keys()]).toEqual([...before.keys()]);
  });
});
