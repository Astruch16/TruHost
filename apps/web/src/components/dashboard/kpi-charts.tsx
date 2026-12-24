import { useId, type CSSProperties, type ReactNode } from 'react';
import type { Dashboard } from '../../lib/api-types';
import { cx } from '../../lib/cx';
import { NIGHT_COLORS } from '../../lib/styles';
import { formatCents, formatCentsShort } from '../../lib/money';
import { shortDate } from '../../lib/months';
import { monthInitial } from '../../lib/trends';
import { sparkline } from '../../lib/sparkline';

/**
 * The small charts under each KPI (docs/design/KpiCards.dc.html, Option A). Decorative: the figures beside them
 * carry the meaning, so they are hidden from screen readers. Hovering a segment shows what it is (its day or stay,
 * and its figure). Every value comes from GET /v1/dashboard.
 */

const DAY = new Intl.DateTimeFormat('en-CA', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });

/** "Tue, Nov 3": day `index` (from 0) of `month`. */
const dayLabel = (month: string, index: number) =>
  DAY.format(new Date(`${month}-${String(index + 1).padStart(2, '0')}T00:00:00Z`));

/**
 * One segment of a small chart that shows what it is on hover: a taller hit area around the mark (so a 6px bar is easy
 * to land on), the mark growing a little, and a dark tip above it. Near the ends the tip lines up with that end, so it
 * stays over the card. `at` is where the segment sits along the chart, 0 to 1. Also used by the Supplies page's strips.
 */
export function Point({
  title,
  lines,
  at,
  className,
  style,
  children,
}: {
  title: string;
  lines: string[];
  at: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <span className={cx('group/pt relative flex h-4 min-w-px items-center', className)} style={style}>
      {children}
      <span
        data-tip
        className={cx(
          'pointer-events-none absolute bottom-full z-20 mb-1 hidden rounded-control bg-ink px-2.5 py-1.5 text-left text-[11px] leading-snug whitespace-nowrap text-white shadow-lg group-hover/pt:block',
          at < 0.25 ? 'left-0' : at > 0.75 ? 'right-0' : 'left-1/2 -translate-x-1/2',
        )}
      >
        <span className="block font-semibold">{title}</span>
        {lines.map((line, i) => (
          <span key={i} className="block text-white/80">
            {line}
          </span>
        ))}
      </span>
    </span>
  );
}

/** The mark inside a Point: grows a little and brightens while its point is hovered. */
const MARK = 'h-1.5 w-full origin-center transition-transform duration-150 group-hover/pt:scale-y-[1.6]';

type StayGross = Dashboard['kpis']['grossByStay'][number];

/**
 * Gross revenue: one segment per stay, each as wide as its share of the month's gross. Hovering one shows its dates,
 * its gross in the month and, with `propertyNames` (several properties), its property. Empty with no gross.
 */
export function StaysBar({ stays, propertyNames }: { stays: StayGross[]; propertyNames?: Map<string, string> }) {
  if (stays.every((s) => s.grossCents === 0)) return <span aria-hidden className="block h-1.5 rounded-[3px] bg-line" />;
  const gap = stays.length > 40 ? 'gap-px' : stays.length > 16 ? 'gap-0.5' : 'gap-1';
  // Where each segment's middle sits along the bar (0 to 1), for lining up its tip.
  const total = stays.reduce((n, s) => n + s.grossCents, 0);
  const middles = stays.map(
    (s, i) => (stays.slice(0, i).reduce((n, x) => n + x.grossCents, 0) + s.grossCents / 2) / total,
  );
  return (
    <span aria-hidden className={cx('flex', gap)}>
      {stays.map((s, i) => {
        const at = middles[i]!;
        const property = propertyNames?.get(s.propertyId);
        return (
          <Point
            key={i}
            title={`${shortDate(s.checkInDate)} – ${shortDate(s.checkOutDate)}`}
            lines={[...(property ? [property] : []), `${formatCents(s.grossCents)} gross this month`]}
            at={at}
            className="transition-[flex-grow] duration-500 ease-out"
            style={{ flexGrow: s.grossCents, flexBasis: 0 }}
          >
            <span data-segment className={cx(MARK, 'rounded-[3px] bg-sky-mid group-hover/pt:brightness-110')} />
          </Point>
        );
      })}
    </span>
  );
}

/** TruPlan fees (lavender), or an owner's expenses (rose): a bar filled to its share of gross (capped at full). */
export function ShareBar({ shareBps, tone = 'lavender' }: { shareBps: number | null; tone?: 'lavender' | 'rose' }) {
  return (
    <span
      aria-hidden
      className={cx('flex h-1.5 overflow-hidden rounded-[3px]', tone === 'rose' ? 'bg-rose-tint' : 'bg-lavender-tint')}
    >
      <span
        className={cx('transition-[width] duration-500 ease-out', tone === 'rose' ? 'bg-rose-mid' : 'bg-[#6A5FB8]')}
        style={{ width: `${Math.min(shareBps ?? 0, 10_000) / 100}%` }}
      />
    </span>
  );
}

const BOOKED = NIGHT_COLORS.booked;
const OPEN = NIGHT_COLORS.open;

/**
 * Nights booked: one segment per day. Booked nights are blue; across several properties a day is as blue as the
 * share of properties booked that night. Nights that couldn't be sold (owner stays, blocks) are paler. Hovering a day
 * shows its date and whether it was booked (or how many of the properties were).
 */
export function NightsStrip({
  month,
  nightsByDay,
}: {
  month: string;
  nightsByDay: { booked: number; available: number }[];
}) {
  return (
    // 1px gaps in narrow cards, so 31 days still read as a strip rather than hairlines.
    <span aria-hidden className="flex gap-px @[13rem]/kpi:gap-0.5">
      {nightsByDay.map((d, i) => {
        const share = d.available > 0 ? Math.min(1, d.booked / d.available) : 0;
        const background =
          d.available === 0
            ? NIGHT_COLORS.unavailable
            : share === 1
              ? BOOKED
              : share === 0
                ? OPEN
                : `color-mix(in srgb, ${BOOKED} ${Math.round(share * 100)}%, ${OPEN})`;
        const status =
          d.available === 0
            ? 'Not available (owner stay or block)'
            : d.available === 1
              ? d.booked > 0
                ? 'Booked'
                : 'Open'
              : `${d.booked} of ${d.available} properties booked`;
        return (
          <Point
            key={i}
            title={dayLabel(month, i)}
            lines={[status]}
            at={(i + 0.5) / nightsByDay.length}
            className="flex-1"
          >
            <span
              className={cx(MARK, 'rounded-[2px] transition-[background-color,transform] duration-300')}
              style={{ background }}
              data-share={share}
            />
          </Point>
        );
      })}
    </span>
  );
}

/**
 * One mark per day of the month, filled on days with something on (as NightsStrip draws nights). Hovering a day
 * shows its date and what's on it (`days[i]`, a line each), or `none` when nothing is.
 */
export function DayMarks({
  month,
  days,
  color,
  none,
}: {
  month: string;
  days: string[][];
  color: string;
  none: string;
}) {
  return (
    <span aria-hidden className="flex gap-px @[13rem]/kpi:gap-0.5">
      {days.map((lines, i) => (
        <Point
          key={i}
          title={dayLabel(month, i)}
          lines={lines.length > 0 ? lines : [none]}
          at={(i + 0.5) / days.length}
          className="flex-1"
        >
          <span
            data-on={lines.length > 0}
            className={cx(MARK, 'rounded-[2px]')}
            style={{ background: lines.length > 0 ? color : 'var(--color-line-soft)' }}
          />
        </Point>
      ))}
    </span>
  );
}

/** Avg. nightly earnings: the lowest and highest nightly earnings of the period. */
export function NightlyRange({ lowCents, highCents }: { lowCents: number | null; highCents: number | null }) {
  return (
    <span className="figure flex justify-between text-xs text-muted">
      <span>Low {lowCents === null ? '—' : formatCentsShort(lowCents)}</span>
      <span>High {highCents === null ? '—' : formatCentsShort(highCents)}</span>
    </span>
  );
}

/**
 * The year's months as a small line chart, each month lettered underneath (J F M…, in the small-label style: bold
 * tracked caps, the latest in ink). A 2px line in the figure's colour over a soft fade, with a dot on the latest
 * month; hovering a month shows its dot, a guide line and its month and value. Months still to come are dashed and paler, and a
 * month without a figure breaks the line. A glance at the trend: the card opens the full chart and a table. Where
 * the points go is lib/sparkline.ts.
 */
export function MonthLine({
  months,
  values,
  upcoming,
  color,
  describe,
}: {
  months: string[];
  values: (number | null)[];
  upcoming: boolean[];
  color: string;
  /** The month and its figure, for the tooltip: "Aug 2026 · $6,125.00". */
  describe: (i: number) => string;
}) {
  const s = sparkline(values, upcoming);
  const fade = `spark-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  // Nothing above zero yet: a quiet grey line along the bottom rather than a coloured one.
  const ink = s.empty ? 'var(--color-line)' : color;
  const latest = upcoming.lastIndexOf(false);
  const n = Math.max(values.length, 1);
  // Dots only where they say something: the latest month with a figure, and a month with no neighbour to draw a line
  // to (it would otherwise not show at all). The rest appear on hover.
  const lastWithFigure = s.points.findLastIndex((p, i) => p !== null && i <= latest);
  const shown = s.points.map((p, i) => p !== null && (i === lastWithFigure || (!s.points[i - 1] && !s.points[i + 1])));
  return (
    <span aria-hidden className="flex flex-col gap-1.5">
      <span className="relative block h-14">
        <svg
          className="absolute inset-0 size-full overflow-visible"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          focusable="false"
        >
          <defs>
            <linearGradient id={fade} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={ink} stopOpacity="0.24" />
              <stop offset="1" stopColor={ink} stopOpacity="0" />
            </linearGradient>
          </defs>
          <line
            x1="0"
            x2="100"
            y1={s.baseline}
            y2={s.baseline}
            stroke="var(--color-line-soft)"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
          {!s.empty && s.area && <path d={s.area} fill={`url(#${fade})`} />}
          {s.solid && (
            <path
              d={s.solid}
              fill="none"
              stroke={ink}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          )}
          {s.dashed && (
            <path
              d={s.dashed}
              fill="none"
              stroke={ink}
              strokeOpacity="0.55"
              strokeWidth="2"
              strokeDasharray="3 4"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>
        {/* A column per month: the dot (drawn here, not in the SVG, so it stays round however wide the card), a guide
            line and the tip on hover. Columns are as wide as the letters' below, so each dot sits over its letter. */}
        <span className="absolute inset-0 flex">
          {s.points.map((p, i) => {
            const at = (i + 0.5) / n;
            return (
              <span key={i} className="group/pt relative h-full min-w-px flex-1">
                <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-line opacity-0 transition-opacity duration-150 group-hover/pt:opacity-100" />
                {p && (
                  <span
                    className={cx(
                      'absolute left-1/2 size-2 -translate-1/2 rounded-full ring-2 ring-surface transition-[opacity,scale] duration-150 group-hover:ring-ground group-hover/pt:scale-[1.35] group-hover/pt:opacity-100',
                      !shown[i] && 'scale-75 opacity-0',
                    )}
                    style={{ top: `${p.y}%`, background: ink, ...(upcoming[i] && shown[i] ? { opacity: 0.55 } : {}) }}
                  />
                )}
                <span
                  className={cx(
                    'pointer-events-none absolute bottom-full z-10 mb-1.5 hidden rounded-control bg-ink px-2 py-1 text-[11px] font-semibold whitespace-nowrap text-white shadow-lg group-hover/pt:block',
                    at < 0.25 ? 'left-0' : at > 0.75 ? 'right-0' : 'left-1/2 -translate-x-1/2',
                  )}
                >
                  {describe(i)}
                </span>
              </span>
            );
          })}
        </span>
      </span>
      {/* Lettered like the app's small labels (bold tracked caps); the latest month that isn't still to come is in ink. */}
      <span className="flex">
        {months.map((m, i) => (
          <span
            key={m}
            className={cx(
              'min-w-px flex-1 text-center text-[9.5px] leading-none font-bold tracking-[0.08em] uppercase',
              i === latest ? 'text-ink' : 'text-muted/80',
            )}
          >
            {monthInitial(m)}
          </span>
        ))}
      </span>
    </span>
  );
}

/** How many of something are in (payouts, receipts), as a bar. */
export function ProgressBar({ done, of }: { done: number; of: number }) {
  return (
    <span aria-hidden className="block h-1.5 overflow-hidden rounded-full bg-line-soft">
      <span
        className="block h-full rounded-full bg-sky-mid transition-[width] duration-500"
        style={{ width: of > 0 ? `${(done / of) * 100}%` : '0%' }}
      />
    </span>
  );
}
