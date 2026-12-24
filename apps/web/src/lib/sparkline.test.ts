import { describe, expect, it } from 'vitest';
import { SPARK_PAD, sparkline } from './sparkline';

describe('sparkline', () => {
  it('puts each month over the middle of its column, the largest at the top and zero on the baseline', () => {
    const s = sparkline([0, 50, 100, 25], [false, false, false, false]);
    expect(s.points).toEqual([
      { x: 12.5, y: 86 },
      { x: 37.5, y: 50 },
      { x: 62.5, y: 14 },
      { x: 87.5, y: 68 },
    ]);
    expect(s.baseline).toBe(100 - SPARK_PAD);
    expect(s.solid).toBe('M12.5 86L37.5 50M37.5 50L62.5 14M62.5 14L87.5 68');
    expect(s.dashed).toBe('');
    expect(s.area).toBe('M12.5 86L12.5 86L37.5 50L62.5 14L87.5 68L87.5 86Z');
    expect(s.empty).toBe(false);
  });

  it('dashes the line into months still to come', () => {
    const s = sparkline([10, 20, 5], [false, false, true]);
    expect(s.solid).toBe('M16.67 50L50 14');
    expect(s.dashed).toBe('M50 14L83.33 68');
  });

  it('breaks the line at a month with no figure, and draws a lone month as a dot only', () => {
    const s = sparkline([10, null, 10, 20], [false, false, false, false]);
    expect(s.points[1]).toBeNull();
    expect(s.solid).toBe('M62.5 50L87.5 14');
    expect(s.area).toBe('M62.5 86L62.5 50L87.5 14L87.5 86Z');

    const one = sparkline([300], [false]);
    expect(one.points).toEqual([{ x: 50, y: 14 }]);
    expect(one.solid).toBe('');
    expect(one.area).toBe('');
  });

  it('lies flat on the baseline with nothing above zero', () => {
    const s = sparkline([0, 0, 0], [false, false, false]);
    expect(s.empty).toBe(true);
    expect(s.points.every((p) => p?.y === 86)).toBe(true);
  });
});
