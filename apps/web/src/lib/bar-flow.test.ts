import { describe, expect, it } from 'vitest';
import { flowMs, flowTimings, quarterPosition } from './bar-flow';

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const still = { delay: 0, duration: 0, easing: 'linear' };

describe('bar flow', () => {
  it.each([
    [50, 75, 450],
    [25, 75, 600],
    [0, 100, 900],
    [100, 0, 900],
    [null, 50, 600],
    [50, 50, 0],
  ] as const)('moving %s → %s takes %sms', (from, to, ms) => {
    expect(flowMs(from, to)).toBe(ms);
  });

  it('one segment takes the whole ease-out', () => {
    expect(flowTimings(50, 75)).toEqual([still, still, { delay: 0, duration: 450, easing: EASE }, still]);
  });

  it('several segments fill one after another, left to right, the last easing to a stop', () => {
    expect(flowTimings(25, 75)).toEqual([
      still,
      { delay: 0, duration: 124, easing: 'linear' },
      { delay: 124, duration: 476, easing: EASE },
      still,
    ]);
  });

  it('draining runs right to left and ends exactly when the move does', () => {
    const t = flowTimings(100, 0);
    expect(t.map((s) => s.delay)).toEqual([...t.map((s) => s.delay)].sort((a, b) => b - a));
    expect(t[3]!.delay).toBe(0);
    for (const i of [2, 1, 0])
      expect(Math.abs(t[i]!.delay - (t[i + 1]!.delay + t[i + 1]!.duration))).toBeLessThanOrEqual(1);
    expect(t[0]!.delay + t[0]!.duration).toBe(900);
    expect(t[0]!.easing).toBe(EASE);
  });

  it('nothing moves when the level stays', () => {
    expect(flowTimings(75, 75)).toEqual([still, still, still, still]);
  });

  it.each([
    [10, 'calc(0 * (((100% - 12px) / 4) + 4px) + 0.4 * ((100% - 12px) / 4))'],
    [25, 'calc(1 * (((100% - 12px) / 4) + 4px) - 2px)'],
    [30, 'calc(1 * (((100% - 12px) / 4) + 4px) + 0.2 * ((100% - 12px) / 4))'],
    [50, 'calc(2 * (((100% - 12px) / 4) + 4px) - 2px)'],
  ] as const)('a restock point of %s%% sits at %s', (pct, css) => {
    expect(quarterPosition(pct, 4)).toBe(css);
  });
});
