/**
 * Smooth lines for charts, drawing only (no figures are computed here). A monotone cubic curve (Fritsch–Carlson, as
 * d3's curveMonotoneX) passes through every point and never overshoots between two of them: between two equal months
 * it stays flat, and it never dips below the lower of two neighbours, so a line of money can't curve under $0.
 */
export type CurvePoint = { x: number; y: number };

const sign = (v: number) => (v < 0 ? -1 : v > 0 ? 1 : 0);

/** Each point's tangent (dy/dx) for a monotone curve through `points` (in order of x). */
function tangents(points: readonly CurvePoint[]): number[] {
  const n = points.length;
  if (n < 2) return points.map(() => 0);
  const slope = (i: number) => (points[i + 1]!.y - points[i]!.y) / (points[i + 1]!.x - points[i]!.x || 1);
  const t = points.map((_, i) => {
    if (i === 0 || i === n - 1) return 0; // ends filled in below
    const h0 = points[i]!.x - points[i - 1]!.x;
    const h1 = points[i + 1]!.x - points[i]!.x;
    const s0 = slope(i - 1);
    const s1 = slope(i);
    const p = (s0 * h1 + s1 * h0) / (h0 + h1 || 1);
    return (sign(s0) + sign(s1)) * Math.min(Math.abs(s0), Math.abs(s1), 0.5 * Math.abs(p)) || 0;
  });
  // The ends lean towards their one neighbour, as d3 does.
  const end = (i: number, j: number, other: number) => {
    const h = points[j]!.x - points[i]!.x;
    return h ? (3 * (points[j]!.y - points[i]!.y)) / h / 2 - other / 2 : other;
  };
  t[0] = n === 2 ? slope(0) : end(0, 1, t[1]!);
  t[n - 1] = n === 2 ? slope(0) : end(n - 2, n - 1, t[n - 2]!);
  return t;
}

const f = (v: number) => Number(v.toFixed(3));

/**
 * The curve through `points` as one cubic Bézier command per gap ("C x1 y1 x2 y2 x y", from point i to i + 1), so a
 * chart can draw stretches of it separately (paler months still to come) and still have one smooth line.
 */
export function monotoneSegments(points: readonly CurvePoint[]): string[] {
  const t = tangents(points);
  return points.slice(1).map((to, i) => {
    const from = points[i]!;
    const h = (to.x - from.x) / 3;
    return `C${f(from.x + h)} ${f(from.y + t[i]! * h)} ${f(to.x - h)} ${f(to.y - t[i + 1]! * h)} ${f(to.x)} ${f(to.y)}`;
  });
}
