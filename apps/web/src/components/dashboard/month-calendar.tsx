import {
  checkoutsByDay,
  monthGrid,
  monthLegend,
  stayLabel,
  stayStyle,
  type CalendarStay,
  type StayStyle,
} from '../../lib/calendar';
import { shortDate } from '../../lib/months';
import { cx } from '../../lib/cx';
import { monogram } from '../../lib/dashboard-format';
import { useWeekStart, weekdayNames } from '../../lib/preferences';
import { CleanMark } from './clean-mark';

const BAR_H = 22;
const BAR_GAP = 4;
/** A bar's sheen (and its legend swatch's): lighter at the top, a touch deeper along the bottom edge. */
const SHEEN = 'pointer-events-none absolute inset-0 bg-linear-to-b from-white/60 via-white/0 via-50% to-black/[0.07]';

/**
 * Month grid with stays as continuous bars, from the middle of the check-in day to the middle of the check-out day (as
 * on Airbnb and Vrbo), and check-outs marked as cleans to schedule. Bars say who's staying when the name is known.
 * With `onSelect`, each bar is a button (e.g. to open the booking). `roomy` is the full-page size: taller days,
 * weekends shaded, days gone by quieter.
 */
export function MonthCalendar({
  month,
  stays,
  propertyNames,
  today,
  showProperty,
  onSelect,
  roomy = false,
  showCleans = true,
}: {
  month: string;
  stays: CalendarStay[];
  propertyNames: Map<string, string>;
  today: string | null;
  showProperty: boolean;
  onSelect?: (stayId: string) => void;
  roomy?: boolean;
  /** Mark check-outs as cleans to schedule (staff); owners see the stays only. */
  showCleans?: boolean;
}) {
  const weekStartsOn = useWeekStart();
  const weeks = monthGrid(month, stays, weekStartsOn);
  const checkouts = checkoutsByDay(month, stays);

  return (
    <div className="scroll-area overflow-x-auto">
      <div className="min-w-[640px] overflow-hidden rounded-inner border border-line">
        {/* Weekdays in the app's small-label style: bold tracked caps. */}
        <div className="grid grid-cols-7 border-b border-line-soft bg-surface text-[11px] font-bold tracking-[0.08em] text-muted uppercase">
          {weekdayNames(weekStartsOn).map((d) => (
            <div key={d} className="px-3 py-2.5">
              {d.slice(0, 3)}
            </div>
          ))}
        </div>
        {weeks.map((week, wi) => (
          <div key={wi} className="relative grid grid-cols-7 border-b border-line-soft last:border-b-0">
            {week.days.map((day, di) => (
              <div
                key={di}
                className={cx(
                  'flex flex-col gap-1 border-r border-line-soft px-2.5 pt-2 last:border-r-0',
                  // Days outside the month: softly hatched.
                  !day
                    ? 'bg-ground/50 bg-[repeating-linear-gradient(135deg,transparent_0_7px,var(--color-line-soft)_7px_8px)]'
                    : roomy && day === today
                      ? 'bg-sky-tint/30'
                      : roomy && isWeekend(di, weekStartsOn) && 'bg-ground/45',
                )}
                style={{ minHeight: (roomy ? 92 : 64) + week.lanes * (BAR_H + BAR_GAP) }}
              >
                {day && (
                  <span
                    className={cx(
                      'figure grid size-7 place-items-center rounded-full text-sm',
                      // In a light circle; today solid blue; days gone by (full page) quieter, without one.
                      day === today
                        ? 'bg-primary font-bold text-white shadow-sm shadow-primary/30'
                        : roomy && today && day < today
                          ? 'text-muted'
                          : 'bg-ground font-medium text-ink',
                    )}
                  >
                    {Number(day.slice(8))}
                  </span>
                )}
                {showCleans && day && checkouts.has(day) && (
                  // A compact chip, in the blue the Arrivals and Departures list uses for check-out and clean.
                  <span className="mt-auto mb-1.5 inline-flex items-center gap-1 self-start rounded-full bg-surface py-0.5 pr-2.5 pl-1 text-xs font-semibold text-primary shadow-xs ring-1 ring-line">
                    <CleanMark size="chip" />
                    Clean{checkouts.get(day)! > 1 ? ` ×${checkouts.get(day)}` : ''}
                  </span>
                )}
              </div>
            ))}
            {week.segments.map((seg) => {
              const style = stayStyle(seg.stay);
              const property = propertyNames.get(seg.stay.propertyId) ?? '';
              const label = `${showProperty ? `${monogram(property)} · ` : ''}${stayLabel(seg.stay)}`;
              const description = `${showProperty ? `${property}: ` : ''}${stayLabel(seg.stay)}, ${style.label}, ${shortDate(
                seg.stay.checkInDate,
              )} to ${shortDate(seg.stay.checkOutDate)}`;
              // Day columns, fractional: a stay starts halfway through its check-in day and ends halfway through its
              // check-out day. A small inset at those midpoints leaves a gap between back-to-back stays.
              const from = seg.startCol + (seg.startsMidDay ? 0.5 : 0);
              const to = seg.endCol + (seg.endsMidDay ? 0.5 : 1);
              const insetStart = seg.continuesBefore ? 0 : 2;
              const insetEnd = seg.continuesAfter ? 0 : 2;
              // The label goes where the bar starts, and again at the start of every week it runs into (truncated if the
              // bar is short there; its title has it in full). A start with less than a day of room that carries on to
              // another row of this month leaves the label to that row.
              const room = to - from >= 1;
              const continuesBelow = seg.continuesAfter && wi < weeks.length - 1;
              const showLabel = seg.continuesBefore || room || !continuesBelow;
              const Bar = onSelect ? 'button' : 'div';
              return (
                <Bar
                  key={seg.stay.id}
                  {...(onSelect
                    ? { type: 'button' as const, onClick: () => onSelect(seg.stay.id), 'aria-label': description }
                    : {})}
                  title={description}
                  className={cx(
                    'absolute flex items-center overflow-hidden text-left text-xs font-semibold whitespace-nowrap',
                    style.bar,
                    // A soft pill raised off the grid: outlined in a darker shade, with a shadow in its own colour. A bar
                    // carrying on into another week is left open (square, no outline) at that end.
                    'border-y shadow-md',
                    style.edge,
                    style.glow,
                    seg.continuesBefore ? 'rounded-l-none border-l-0 pl-2' : 'rounded-l-full border-l pl-2.5',
                    seg.continuesAfter ? 'rounded-r-none border-r-0 pr-2' : 'rounded-r-full border-r pr-2.5',
                    onSelect &&
                      'cursor-pointer transition-[translate,box-shadow,filter] duration-200 ease-out hover:-translate-y-px hover:shadow-lg hover:brightness-[0.98] focus-visible:z-10 motion-reduce:transition-none motion-reduce:hover:translate-y-0',
                  )}
                  style={{
                    left: `calc(${(from / 7) * 100}% + ${insetStart}px)`,
                    width: `calc(${((to - from) / 7) * 100}% - ${insetStart + insetEnd}px)`,
                    top: 40 + seg.lane * (BAR_H + BAR_GAP),
                    height: BAR_H,
                  }}
                >
                  <span aria-hidden className={SHEEN} />
                  <span className="relative min-w-0 truncate">{showLabel ? label : ''}</span>
                </Bar>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Saturday or Sunday, for a column of a week that starts on `weekStartsOn`. */
const isWeekend = (column: number, weekStartsOn: number) => [0, 6].includes((column + weekStartsOn) % 7);

/**
 * What the colours mean, for this month only: a channel (or owner stay, or block) is listed once a stay of it is on
 * the calendar, and "Clean to schedule" once a check-out falls in the month. Nothing on the calendar, no legend.
 */
export function CalendarLegend({
  month,
  stays,
  showCleans = true,
}: {
  month: string;
  stays: readonly CalendarStay[] | undefined;
  showCleans?: boolean;
}) {
  const legend = monthLegend(month, stays ?? []);
  const styles = legend.styles;
  const cleans = showCleans && legend.cleans;
  if (styles.length === 0 && !cleans) return null;
  return (
    <ul aria-label="Calendar key" className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-bold text-ink">
      {styles.map((s) => (
        <li key={s.key} className="flex items-center gap-1.5">
          <StaySwatch style={s} /> {s.label}
        </li>
      ))}
      {cleans && (
        <li className="flex items-center gap-1.5">
          <CleanMark size="sm" /> Clean to schedule
        </li>
      )}
    </ul>
  );
}

/**
 * A stay's colour with the same fill, outline, sheen and shadow as the bars on the calendar: a little bar (the
 * calendar key's swatches) or a dot (the Arrivals and Departures list).
 */
export function StaySwatch({
  style,
  shape = 'bar',
  className,
}: {
  style: StayStyle;
  shape?: 'bar' | 'dot';
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cx(
        'relative shrink-0 overflow-hidden rounded-full border shadow-sm',
        shape === 'dot' ? 'size-3.5' : 'h-3.5 w-7',
        style.bar,
        style.edge,
        style.glow,
        className,
      )}
    >
      <span className={SHEEN} />
    </span>
  );
}
