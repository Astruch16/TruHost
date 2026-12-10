import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cx } from '../../lib/cx';
import { addMonths, monthLabel } from '../../lib/months';
import { monotoneSegments } from '../../lib/curves';
import { useTweened } from '../../lib/motion';
import {
  bestMonth,
  hasFigures,
  monthInitial,
  monthShort,
  monthBand,
  monthX,
  niceScale,
  periodNote,
  TREND_METRICS,
  trendMetric,
  yearMonths,
  type TrendMetric,
  type TrendMonth,
  type YearQuery,
} from '../../lib/trends';
import type { DashboardYear } from '../../lib/api-types';
import { PillTabs } from '../ui/pill-tabs';
import { Skeleton } from '../ui/skeleton';

/**
 * The year by month as a line chart: pick a figure (gross, TruPlan fees, net to owners, nights, occupancy, avg.
 * nightly), step through the months (‹ ›, the arrow keys, or a click on the chart) and through the years. The chosen
 * month's figure leads, with the month before it and the year's best month beside it. Hovering shows any month's
 * value; months still to come are paler (booked so far). A table shows the same numbers.
 *
 * Changes are smooth: the chosen figure's pill slides, the line and dots glide to their new values, the axis and
 * the readout fade in, and while another year loads the last one stays on screen, dimmed (the year before the one
 * shown is fetched ahead, so stepping back is usually instant). All of it is still under reduced motion.
 *
 * `year` is the dashboard's own year (January through its month); other years load through `yearQuery`. Every value
 * is the API's (GET /v1/dashboard/year); the scale is only for drawing, and nothing here calculates money.
 */
export function TrendsChart({
  year: current,
  yearQuery,
  initialMetric = 'gross',
}: {
  year: DashboardYear;
  yearQuery: YearQuery;
  initialMetric?: TrendMetric;
}) {
  const [metric, setMetric] = useState<TrendMetric>(initialMetric);
  const [table, setTable] = useState(false);
  const [picked, setPicked] = useState(current.through);
  const shownYear = Number(picked.slice(0, 4));
  const isCurrent = shownYear === current.year;
  const other = useQuery({ ...yearQuery(`${shownYear}-12`), enabled: !isCurrent });
  const data = isCurrent ? current : other.data?.year === shownYear ? other.data : undefined;
  // While another year loads, the last year shown stays on screen (dimmed) rather than a blank placeholder.
  const [lastData, setLastData] = useState(data);
  if (data && data !== lastData) setLastData(data);
  const loading = !data && !other.isError;
  const view = data ?? (loading ? lastData : undefined);

  // The chosen month, kept within the months the year has (a year switch keeps the month where it can).
  const months = view?.months ?? [];
  const selected = months.find((x) => x.month === picked) ?? months.at(-1);
  const lastYear = Math.max(current.year, Number(current.today.slice(0, 4)));
  // Years before the properties' figures start (the API's `since`) aren't offered: they'd only be empty.
  const canPrevYear = data?.since != null && Number(data.since.slice(0, 4)) < shownYear;
  const canNextYear = shownYear < lastYear;
  // Fetch the year before ahead of time, so stepping back is usually instant.
  const qc = useQueryClient();
  useEffect(() => {
    if (canPrevYear) void qc.prefetchQuery(yearQuery(`${shownYear - 1}-12`));
    // `yearQuery` is rebuilt on every render of the parent; the year is what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qc, shownYear, canPrevYear]);
  const pick = (month: string) => setPicked(month);
  const stepYear = (by: number) => setPicked(`${shownYear + by}${picked.slice(4)}`);
  const stepMonth = (by: number) => {
    const from = selected?.month ?? picked;
    const to = addMonths(from, by);
    if (Number(to.slice(0, 4)) !== shownYear) {
      if (by < 0 ? !canPrevYear : !canNextYear) return;
      setPicked(to);
    } else if (months.some((x) => x.month === to)) setPicked(to);
  };
  const atStart = !selected || (selected.month === months[0]?.month && !canPrevYear);
  const atEnd =
    !selected || (selected.month === months.at(-1)?.month && (!selected.month.endsWith('-12') || !canNextYear));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PillTabs label="Figure" options={TREND_METRICS} value={metric} onChange={setMetric} />
        <button
          type="button"
          onClick={() => setTable((v) => !v)}
          className="text-sm font-semibold text-primary link-underline"
        >
          {table ? 'View as Chart' : 'View as Table'}
        </button>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className={cx('min-w-0 transition-opacity duration-200', loading && 'opacity-50')}>
          <Readout data={view} selected={selected} metric={metric} />
        </div>
        <div className="flex items-center gap-2">
          <Stepper
            label={selected ? monthLabel(selected.month) : monthLabel(picked)}
            what="month"
            onPrev={() => stepMonth(-1)}
            onNext={() => stepMonth(1)}
            prevDisabled={atStart}
            nextDisabled={atEnd}
            wide
          />
          <Stepper
            label={String(shownYear)}
            what="year"
            onPrev={() => stepYear(-1)}
            onNext={() => stepYear(1)}
            prevDisabled={!canPrevYear}
            nextDisabled={!canNextYear}
          />
        </div>
      </div>

      {!view ? (
        other.isError ? (
          <p className="grid h-60 place-items-center rounded-inner bg-ground text-sm text-muted">
            <span>
              Couldn’t load {shownYear}.{' '}
              <button
                type="button"
                className="font-semibold text-primary link-underline"
                onClick={() => void other.refetch()}
              >
                Try Again
              </button>
            </span>
          </p>
        ) : (
          <Skeleton className="h-60 rounded-inner" />
        )
      ) : table ? (
        <div
          key="table"
          aria-busy={loading || undefined}
          className={cx('@container/table animate-fade-in transition-opacity duration-200', loading && 'opacity-50')}
        >
          <MonthTable year={view} metric={metric} selected={selected?.month ?? null} onPick={pick} />
        </div>
      ) : (
        <div
          key="chart"
          aria-busy={loading || undefined}
          className={cx('animate-fade-in transition-opacity duration-200', loading && 'opacity-50')}
        >
          <LineChart year={view} metric={metric} selected={selected?.month ?? null} onPick={pick} />
        </div>
      )}
    </div>
  );
}

/** The chosen month's figure, large, with the month before it and the year's best month. */
function Readout({
  data,
  selected,
  metric,
}: {
  data: DashboardYear | undefined;
  selected: TrendMonth | undefined;
  metric: TrendMetric;
}) {
  const m = trendMetric(metric);
  if (!data) return <Skeleton className="h-16 w-56 rounded-inner" />;
  // A span wholly before the properties' start has no months to show.
  if (!selected) return <p className="text-sm text-muted">No figures for {data.year}</p>;
  const value = m.value(selected);
  const before = data.months.find((x) => x.month === addMonths(selected.month, -1));
  const beforeValue = before ? m.value(before) : null;
  const best = bestMonth(data.months, m.value);
  const note = periodNote(selected.period);
  return (
    <div key={`${metric}-${selected.month}`} aria-live="polite" className="min-w-0 animate-rise-in">
      <p className="text-xs font-semibold tracking-wide text-muted uppercase">
        {m.label} · {monthLabel(selected.month)}
        {note && <span className="tracking-normal normal-case"> ({note})</span>}
      </p>
      {value === null ? (
        // No figure for the month (e.g. avg. nightly before any stay has finished): a long hairline where the
        // number goes, the same height as one, so it reads as "nothing yet" rather than a bold dash.
        <p className="flex h-[2.1875rem] items-center">
          <span aria-hidden className="block h-px w-14 bg-ink/45" />
          <span className="sr-only">No figure yet</span>
        </p>
      ) : (
        <p className="figure text-[1.75rem] leading-tight font-bold tracking-[-0.02em] text-ink">{m.format(value)}</p>
      )}
      <p className="mt-0.5 flex flex-wrap gap-x-3 text-[13px] text-muted">
        {before && (
          <span>
            {monthShort(before.month)}:{' '}
            <strong className="figure font-semibold text-ink">
              {beforeValue === null ? '—' : m.format(beforeValue)}
            </strong>
          </span>
        )}
        {best && (
          <span>
            Best ({monthShort(best.month)}):{' '}
            <strong className="figure font-semibold text-ink">{m.format(m.value(best)!)}</strong>
          </span>
        )}
      </p>
    </div>
  );
}

function Stepper({
  label,
  what,
  onPrev,
  onNext,
  prevDisabled,
  nextDisabled,
  wide,
}: {
  label: string;
  what: string;
  onPrev: () => void;
  onNext: () => void;
  prevDisabled: boolean;
  nextDisabled: boolean;
  wide?: boolean;
}) {
  const button =
    'grid size-8 place-items-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink focus-visible:outline-2 focus-visible:outline-sky-deep disabled:pointer-events-none disabled:opacity-35';
  return (
    <div className="inline-flex items-center rounded-full bg-surface p-0.5 ring-1 ring-line">
      <button type="button" aria-label={`Previous ${what}`} className={button} onClick={onPrev} disabled={prevDisabled}>
        <ChevronLeft aria-hidden className="size-4" />
      </button>
      <span className={cx('figure text-center text-sm font-semibold text-ink', wide ? 'min-w-28' : 'min-w-11')}>
        {label}
      </span>
      <button type="button" aria-label={`Next ${what}`} className={button} onClick={onNext} disabled={nextDisabled}>
        <ChevronRight aria-hidden className="size-4" />
      </button>
    </div>
  );
}

/**
 * The same months as a table: each row has the month (with "so far" or "booked so far" as a small tag), a thin bar
 * of its value against the year's largest, and the value. A month with no figure shows a short hairline, like the
 * readout. The chosen month's row is highlighted (rounded, inset from the card edge); clicking a month picks it.
 */
function MonthTable({
  year,
  metric,
  selected,
  onPick,
}: {
  year: DashboardYear;
  metric: TrendMetric;
  selected: string | null;
  onPick: (month: string) => void;
}) {
  const m = trendMetric(metric);
  const values = year.months.map((x) => m.value(x));
  const max = Math.max(0, ...values.map((v) => Math.abs(v ?? 0)));
  return (
    <table className="w-full border-separate border-spacing-y-0.5 text-sm">
      <caption className="sr-only">
        {m.label} by month, {year.year}
      </caption>
      <thead>
        <tr className="text-left text-[11px] font-bold tracking-[0.08em] text-muted uppercase">
          <th scope="col" className="px-3 pb-2 font-bold">
            Month
          </th>
          <th scope="col" className="hidden w-full px-3 pb-2 @md/table:table-cell">
            <span className="sr-only">Compared with the year</span>
          </th>
          <th scope="col" className="px-3 pb-2 text-right font-bold whitespace-nowrap">
            {m.label}
          </th>
        </tr>
      </thead>
      <tbody>
        {year.months.map((month, i) => {
          const value = values[i] ?? null;
          const note = periodNote(month.period);
          const chosen = month.month === selected;
          const upcoming = month.period === 'UPCOMING';
          return (
            <tr
              key={month.month}
              onClick={() => onPick(month.month)}
              className={cx(
                'group cursor-pointer transition-colors [&>td]:transition-colors',
                chosen ? '[&>td]:bg-ground' : 'hover:[&>td]:bg-ground/50',
              )}
            >
              <td className="rounded-l-inner px-3 py-2 whitespace-nowrap">
                <button
                  type="button"
                  aria-pressed={chosen}
                  onClick={(e) => {
                    e.stopPropagation();
                    onPick(month.month);
                  }}
                  className={cx(
                    'text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-deep',
                    chosen ? 'font-semibold text-ink' : upcoming ? 'text-muted' : 'text-ink',
                  )}
                >
                  {monthLabel(month.month)}
                </button>
                {note && (
                  <span
                    className={cx(
                      'ml-2 rounded-full border border-ink px-2 py-px align-[1px] text-[11px] font-semibold text-ink',
                      chosen ? 'bg-surface' : 'bg-ground',
                    )}
                  >
                    {note}
                  </span>
                )}
              </td>
              <td aria-hidden className="hidden px-3 py-2 @md/table:table-cell">
                <span className={cx('block h-1.5 overflow-hidden rounded-full', chosen ? 'bg-surface' : 'bg-ground')}>
                  {value !== null && max > 0 && (
                    <span
                      className="block h-full rounded-full transition-[width] duration-500 ease-out"
                      style={{
                        width: `${(Math.abs(value) / max) * 100}%`,
                        background: m.color,
                        opacity: upcoming ? 0.45 : 1,
                      }}
                    />
                  )}
                </span>
              </td>
              <td className="figure rounded-r-inner px-3 py-2 text-right font-semibold whitespace-nowrap text-ink">
                {value === null ? (
                  <>
                    <span aria-hidden className="inline-block h-px w-5 bg-ink/35 align-middle" />
                    <span className="sr-only">No figure</span>
                  </>
                ) : (
                  m.format(value)
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/**
 * The line itself: twelve month columns, January to December. A 2px line through dot markers with a pale wash under
 * it; months to come are paler. The chosen month carries a dot on the line, which glides to each month as it's chosen;
 * hovering any other month shows a smaller dot and its value. Each month with a figure is a button (arrow keys move between them).
 */
function LineChart({
  year,
  metric,
  selected,
  onPick,
}: {
  year: DashboardYear;
  metric: TrendMetric;
  selected: string | null;
  onPick: (month: string) => void;
}) {
  const m = trendMetric(metric);
  const [hover, setHoverMonth] = useState<string | null>(null);
  // The last month hovered: the marker and tooltip stay there while they fade out, and glide on from there.
  const [lastHover, setLastHover] = useState<string | null>(null);
  const setHover = (month: string | null) => {
    setHoverMonth(month);
    if (month) setLastHover(month);
  };
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  // The year's months from the first with figures (the properties' start, if it's this year), not empty ones before it.
  const start = year.since?.startsWith(`${year.year}-`) ? year.since.slice(0, 7) : null;
  const slots = yearMonths(year.year)
    .filter((month) => !start || month >= start)
    .map((month) => {
      const row = year.months.find((x) => x.month === month);
      return { month, row, value: row ? m.value(row) : null };
    });
  const scale = niceScale(slots.map((s) => s.value ?? 0));
  const range = scale.max - scale.min;
  const y = (v: number) => ((scale.max - v) / range) * 100; // % from the top
  const x = (i: number) => monthX(i, slots.length); // % from the left: the first month on the y-axis
  const ticks = Array.from({ length: Math.round(range / scale.step) + 1 }, (_, i) => scale.max - i * scale.step);
  const zero = y(0);
  // Each month's height (% from the top), gliding from where it was whenever the figure, year or scale changes.
  const ys = useTweened(
    slots.map((s) => (s.value === null ? null : y(s.value))),
    zero,
  );
  const gridKey = `${metric}-${year.year}-${scale.max}-${scale.step}`;

  // The line: one smooth curve through each unbroken stretch of months with a figure (a monotone curve, so it never
  // swings past a month's value or below $0), drawn a gap at a time so months still to come can be paler. Under each
  // finished stretch, a wash down to $0.
  const points = slots.map((s, i) =>
    ys[i] == null ? null : { x: x(i), y: ys[i]!, upcoming: s.row?.period === 'UPCOMING' },
  );
  const stretches: { i: number; x: number; y: number; upcoming: boolean }[][] = [];
  points.forEach((p, i) => {
    if (!p) return stretches.push([]);
    if (stretches.length === 0) stretches.push([]);
    stretches.at(-1)!.push({ i, ...p });
  });
  const segments = stretches.flatMap((run) => {
    const curve = monotoneSegments(run);
    return curve.map((c, j) => ({
      key: slots[run[j + 1]!.i]!.month,
      d: `M${run[j]!.x} ${run[j]!.y} ${c}`,
      faint: run[j + 1]!.upcoming,
    }));
  });
  const washes = stretches.flatMap((run) => {
    const done = run.filter((p) => !p.upcoming);
    if (done.length < 2) return [];
    const curve = monotoneSegments(run).slice(0, done.length - 1);
    return [`M${done[0]!.x} ${zero} L${done[0]!.x} ${done[0]!.y} ${curve.join(' ')} L${done.at(-1)!.x} ${zero} Z`];
  });

  const withFigures = slots.filter((s) => s.row);
  const onKey = (e: KeyboardEvent, month: string) => {
    const at = withFigures.findIndex((s) => s.month === month);
    const to =
      e.key === 'ArrowLeft' || e.key === 'ArrowDown'
        ? withFigures[at - 1]
        : e.key === 'ArrowRight' || e.key === 'ArrowUp'
          ? withFigures[at + 1]
          : e.key === 'Home'
            ? withFigures[0]
            : e.key === 'End'
              ? withFigures.at(-1)
              : undefined;
    if (!to) return;
    e.preventDefault();
    onPick(to.month);
    buttons.current.get(to.month)?.focus();
  };
  const focusable = selected ?? withFigures.at(-1)?.month;
  // The hover marker and tooltip sit on the hovered month, or the last one while they fade out.
  const markerAt = slots.findIndex((s) => s.month === (hover ?? lastHover));
  const marker = markerAt >= 0 && slots[markerAt]!.row && ys[markerAt] != null ? slots[markerAt]! : null;
  const showMarker = hover !== null && marker !== null;
  // The chosen month's dot: only where the month has a figure on the line.
  const chosenAt = slots.findIndex((s) => s.month === selected);
  const chosen = chosenAt >= 0 && ys[chosenAt] != null ? slots[chosenAt]! : null;
  // Glides between months rather than jumping (instant under reduced motion, by the global rule).
  const glide = 'transition-[left,top,opacity,transform] duration-200 ease-out';
  const hasUpcoming = year.months.some((x) => x.period === 'UPCOMING');

  return (
    <figure className="@container/chart flex flex-col gap-2">
      <figcaption className="sr-only">
        {m.label} by month, {year.year}
        {hasUpcoming && '. Paler months are booked so far.'}
      </figcaption>
      {/* Room on the right for the last month's name and dot, centred on the chart's right edge. */}
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 pr-3">
        <div key={gridKey} className="relative h-60 w-12 animate-rise-in" aria-hidden>
          {ticks.map((v) => (
            <span
              key={v}
              className="figure absolute right-0 -translate-y-1/2 text-[11px] text-muted"
              style={{ top: `${y(v)}%` }}
            >
              {m.tick(v)}
            </span>
          ))}
        </div>
        <div className="relative h-60" onMouseLeave={() => setHover(null)}>
          {ticks.map((v) => (
            <span
              key={`${gridKey}-${v}`}
              aria-hidden
              className={cx('absolute inset-x-0 h-px animate-fade-in', v === 0 ? 'bg-ink/25' : 'bg-line-soft')}
              style={{ top: `${y(v)}%` }}
            />
          ))}
          <svg
            aria-hidden
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 size-full overflow-visible"
          >
            {washes.map((d, i) => (
              <path key={i} d={d} opacity={0.1} style={{ fill: m.color, transition: 'fill 300ms' }} />
            ))}
            {segments.map((s) => (
              <path
                key={s.key}
                d={s.d}
                fill="none"
                style={{ stroke: m.color, transition: 'stroke 300ms' }}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
                opacity={s.faint ? 0.45 : 1}
              />
            ))}
          </svg>
          {/* The chosen month's dot, on the line: it glides along to the month the stepper (or a click, or the arrow keys)
              moves to, and rides the line when the figure or year changes. Ringed in the surface colour, with a soft
              shadow in the line's colour. */}
          {chosen && (
            <span
              aria-hidden
              className="absolute size-3.5 rounded-full ring-[2.5px] ring-surface transition-[left,top] duration-300 ease-out"
              style={{
                left: `${x(chosenAt)}%`,
                top: `${ys[chosenAt]}%`,
                background: m.color,
                transform: 'translate(-50%, -50%)',
                boxShadow: `0 2px 6px color-mix(in srgb, ${m.color} 45%, transparent)`,
              }}
            />
          )}
          {/* Hovering another month: a smaller dot there and its figure above it, gliding from month to month and fading
              in and out. On the chosen month, its own dot is enough. */}
          {marker && (
            <>
              <span
                aria-hidden
                className={cx('absolute size-3 rounded-full ring-2 ring-surface', glide)}
                style={{
                  left: `${x(markerAt)}%`,
                  top: `${ys[markerAt]}%`,
                  background: m.color,
                  opacity: showMarker && marker.month !== selected ? 1 : 0,
                  transform: `translate(-50%, -50%) scale(${showMarker ? 1 : 0.5})`,
                }}
              />
              <span
                aria-hidden
                className={cx(
                  'pointer-events-none absolute z-10 rounded-control bg-ink px-2.5 py-1.5 text-xs whitespace-nowrap text-white shadow-lg',
                  glide,
                )}
                style={{
                  left: `${x(markerAt)}%`,
                  top: `calc(${ys[markerAt]}% - 12px)`,
                  opacity: showMarker ? 1 : 0,
                  // Anchored from its left edge at the first month to its right edge at the last, so it slides
                  // smoothly and never runs off the chart.
                  transform: `translate(-${x(markerAt)}%, -100%) translateY(${showMarker ? 0 : 4}px)`,
                }}
              >
                <span className="font-semibold">{monthLabel(marker.month)}</span>
                <span className="figure block">
                  {marker.value === null ? '—' : m.format(marker.value)}
                  {marker.row && periodNote(marker.row.period) && (
                    <span className="text-white/70"> {periodNote(marker.row.period)}</span>
                  )}
                </span>
              </span>
            </>
          )}
          {!hasFigures(year.months) && (
            <p className="absolute inset-x-0 top-1/3 text-center text-sm font-semibold text-muted">
              {year.months.length === 0 && year.since
                ? `Figures start in ${monthLabel(year.since.slice(0, 7))}`
                : `No stays in ${year.year}`}
            </p>
          )}
          {/* One band per month, halfway to each neighbour: the hit target, the whole height of the chart */}
          <div role="group" aria-label={`${m.label} by month`} className="absolute inset-0">
            {slots.map((s, i) =>
              s.row ? (
                <button
                  key={s.month}
                  ref={(el) => {
                    if (el) buttons.current.set(s.month, el);
                    else buttons.current.delete(s.month);
                  }}
                  type="button"
                  tabIndex={s.month === focusable ? 0 : -1}
                  aria-pressed={s.month === selected}
                  aria-label={`${monthLabel(s.month)}: ${s.value === null ? 'no figure' : m.format(s.value)}${
                    periodNote(s.row.period) ? ` (${periodNote(s.row.period)})` : ''
                  }`}
                  onMouseEnter={() => setHover(s.month)}
                  onFocus={() => setHover(s.month)}
                  onBlur={() => setHover(null)}
                  onClick={() => onPick(s.month)}
                  onKeyDown={(e) => onKey(e, s.month)}
                  className="absolute inset-y-0 cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-deep"
                  style={{ left: `${monthBand(i, slots.length)[0]}%`, width: `${monthBand(i, slots.length)[1]}%` }}
                />
              ) : null,
            )}
          </div>
        </div>
        <span />
        {/* Each month's name under its point (the first under the y-axis). */}
        <div aria-hidden className="relative mt-1.5 h-4">
          {slots.map((s, i) => (
            <span
              key={s.month}
              style={{ left: `${x(i)}%` }}
              className={cx(
                'absolute top-0 -translate-x-1/2 text-center text-[11px] leading-4 whitespace-nowrap',
                s.month === selected ? 'font-bold text-ink' : s.row ? 'font-medium text-muted' : 'text-muted/50',
              )}
            >
              <span className="hidden @[30rem]/chart:inline">{monthShort(s.month)}</span>
              <span className="@[30rem]/chart:hidden">{monthInitial(s.month)}</span>
            </span>
          ))}
        </div>
      </div>
      {hasUpcoming && <p className="text-xs text-muted">Paler months are booked so far.</p>}
    </figure>
  );
}
