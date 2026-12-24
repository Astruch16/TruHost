/**
 * Where a small month line chart's points and lines go (components/dashboard/kpi-charts.tsx, MonthLine): pure
 * geometry for drawing, no figures worked out. Coordinates are percentages of the plot: x is the middle of the
 * month's column (so a point sits over its month's letter), y runs from 0 at the top to 100 at the bottom. The
 * largest value sits PAD from the top and zero PAD from the bottom, so dots at either end aren't cut off.
 */
export const SPARK_PAD = 14;

export interface SparkPoint {
  x: number;
  y: number;
}

export interface Sparkline {
  /** One per month: null where the month has no figure (the line breaks there). */
  points: (SparkPoint | null)[];
  /** The line through months that have happened (or are under way). */
  solid: string;
  /** The line on into months still to come: drawn dashed and paler. */
  dashed: string;
  /** The fill under the line, down to the zero line. */
  area: string;
  /** Where zero sits. */
  baseline: number;
  /** Nothing above zero: the chart is drawn as a flat, quiet line. */
  empty: boolean;
}

const r = (n: number) => Math.round(n * 100) / 100;

export function sparkline(values: readonly (number | null)[], upcoming: readonly boolean[]): Sparkline {
  const n = values.length;
  const max = Math.max(0, ...values.map((v) => v ?? 0));
  const baseline = 100 - SPARK_PAD;
  const points = values.map((v, i) =>
    v === null
      ? null
      : {
          x: r(((i + 0.5) / Math.max(n, 1)) * 100),
          y: r(max > 0 ? SPARK_PAD + (1 - Math.max(0, v) / max) * (100 - 2 * SPARK_PAD) : baseline),
        },
  );

  const solid: string[] = [];
  const dashed: string[] = [];
  const area: string[] = [];
  // Each run of months with figures is drawn on its own; a month without one breaks the line.
  let run: { i: number; p: SparkPoint }[] = [];
  const flush = () => {
    if (run.length > 1) {
      for (let k = 1; k < run.length; k++) {
        const a = run[k - 1]!;
        const b = run[k]!;
        // A step into a month still to come is a forecast of sorts: dashed.
        (upcoming[b.i] ? dashed : solid).push(`M${a.p.x} ${a.p.y}L${b.p.x} ${b.p.y}`);
      }
      const first = run[0]!.p;
      const last = run.at(-1)!.p;
      area.push(`M${first.x} ${baseline}${run.map(({ p }) => `L${p.x} ${p.y}`).join('')}L${last.x} ${baseline}Z`);
    }
    run = [];
  };
  points.forEach((p, i) => (p ? run.push({ i, p }) : flush()));
  flush();

  return { points, solid: solid.join(''), dashed: dashed.join(''), area: area.join(''), baseline, empty: max === 0 };
}
