/** A quarter segment's fill timing: when it starts moving (ms after the change), for how long, and how it eases. */
export interface SegmentTiming {
  delay: number;
  duration: number;
  easing: string;
}

const QUARTER = 25;
const SEGMENTS = [0, 25, 50, 75] as const;
const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';

/** How long a level bar takes to move from one level to another: longer for a longer move, never more than 0.9s. */
export function flowMs(from: number | null, to: number | null): number {
  const distance = Math.abs((to ?? 0) - (from ?? 0));
  return distance === 0 ? 0 : Math.round(300 + 6 * distance);
}

/** When the moving edge of an ease-out (cubic) has covered `fraction` of the way: the inverse of 1 - (1 - t)³. */
function timeAt(fraction: number): number {
  return 1 - Math.cbrt(1 - Math.min(1, Math.max(0, fraction)));
}

/**
 * Timings for the four quarter segments of a level bar, so that a change reads as one fill flowing across them (left
 * to right going up, right to left going down) and easing to a stop, rather than every segment moving at once. Each
 * segment fills (or drains) in turn, over the share of the overall ease-out that its part of the move takes up.
 */
export function flowTimings(from: number | null, to: number | null): SegmentTiming[] {
  const a = from ?? 0;
  const b = to ?? 0;
  const total = flowMs(from, to);
  const distance = Math.abs(b - a);
  return SEGMENTS.map((lo) => {
    const hi = lo + QUARTER;
    const enter = b > a ? Math.max(lo, a) : Math.min(hi, a);
    const exit = b > a ? Math.min(hi, b) : Math.max(lo, b);
    // A segment the move doesn't cross keeps still.
    if (distance === 0 || (b > a ? exit <= enter : exit >= enter)) {
      return { delay: 0, duration: 0, easing: 'linear' };
    }
    const start = timeAt(Math.abs(enter - a) / distance);
    const end = timeAt(Math.abs(exit - a) / distance);
    const last = exit === b;
    const only = last && enter === a;
    return {
      delay: Math.round(total * start),
      duration: Math.round(total * (end - start)),
      // One segment: the whole ease-out on it. Several: steady through the middle, the last one easing to a stop.
      easing: only || last ? EASE_OUT : 'linear',
    };
  });
}

/**
 * Where a restock point sits along a bar of four quarter segments with `gapPx` between them, as a CSS length: within
 * its segment, or in the gap when it falls exactly on a boundary (25%, 50%).
 */
export function quarterPosition(pct: number, gapPx: number): string {
  const p = Math.min(100, Math.max(0, pct));
  const segment = Math.min(3, Math.floor(p / QUARTER));
  const within = (p - segment * QUARTER) / QUARTER;
  const width = `((100% - ${3 * gapPx}px) / 4)`;
  if (within === 0 && segment > 0) return `calc(${segment} * (${width} + ${gapPx}px) - ${gapPx / 2}px)`;
  return `calc(${segment} * (${width} + ${gapPx}px) + ${within} * ${width})`;
}
