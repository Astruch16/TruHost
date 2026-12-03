import { describe, expect, it } from 'vitest';
import { monotoneSegments } from './curves';

/** The curve's points along each segment, sampled from its Bézier commands. */
function sample(points: { x: number; y: number }[], steps = 20) {
  const out: { x: number; y: number }[] = [];
  monotoneSegments(points).forEach((c, i) => {
    const [x1, y1, x2, y2, x, y] = c.slice(1).split(/[ ]/).map(Number) as number[];
    const p0 = points[i]!;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const u = 1 - t;
      out.push({
        x: u ** 3 * p0.x + 3 * u * u * t * x1! + 3 * u * t * t * x2! + t ** 3 * x!,
        y: u ** 3 * p0.y + 3 * u * u * t * y1! + 3 * u * t * t * y2! + t ** 3 * y!,
      });
    }
  });
  return out;
}

describe('monotoneSegments', () => {
  it('draws one curve command per gap, ending on each point', () => {
    const segs = monotoneSegments([
      { x: 5, y: 100 },
      { x: 15, y: 40 },
      { x: 25, y: 60 },
    ]);
    expect(segs).toHaveLength(2);
    expect(segs[0]).toMatch(/ 15 40$/);
    expect(segs[1]).toMatch(/ 25 60$/);
  });

  it('stays flat between equal months, and never goes past its neighbours (so never below zero)', () => {
    // y grows downwards, as on screen: 100 is the $0 line.
    const points = [
      { x: 5, y: 100 },
      { x: 15, y: 100 },
      { x: 25, y: 20 },
      { x: 35, y: 30 },
      { x: 45, y: 100 },
      { x: 55, y: 100 },
    ];
    const curve = sample(points);
    for (const p of curve) {
      expect(p.y).toBeLessThanOrEqual(100 + 1e-9);
      expect(p.y).toBeGreaterThanOrEqual(20 - 1e-9);
    }
    // Between the two $0 months at each end, it's exactly flat.
    expect(curve.slice(0, 21).every((p) => Math.abs(p.y - 100) < 1e-9)).toBe(true);
    expect(curve.slice(-21).every((p) => Math.abs(p.y - 100) < 1e-9)).toBe(true);
  });

  it('handles one or two points', () => {
    expect(monotoneSegments([{ x: 50, y: 10 }])).toEqual([]);
    expect(
      monotoneSegments([
        { x: 0, y: 0 },
        { x: 30, y: 30 },
      ]),
    ).toEqual(['C10 10 20 20 30 30']);
  });
});
