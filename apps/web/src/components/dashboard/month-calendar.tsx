import * as Tooltip from '@radix-ui/react-tooltip';
import { Plus } from 'lucide-react';
import {
  checkoutsByDay,
  freeOnNight,
  monthGrid,
  monthLegend,
  barLabel,
  stayStyle,
  type CalendarStay,
  type StayStyle,
} from '../../lib/calendar';
import { shortDate } from '../../lib/months';
import { cx } from '../../lib/cx';
import { sheenStyles } from '../../lib/styles';
import { monogram } from '../../lib/dashboard-format';
import { useWeekStart, weekdayNames } from '../../lib/preferences';
import { CleanMark } from './clean-mark';
import { StayTooltip } from './stay-tooltip';

const BAR_H = 22;
const BAR_GAP = 4;
/** A bar's sheen (and its legend swatch's): lighter at the top, a touch deeper along the bottom edge. */
const SHEEN = sheenStyles;

/**
 * Month grid with stays as continuous bars, from the middle of the check-in day to the middle of the check-out day (as
 * on Airbnb and Vrbo), and check-outs marked as cleans to schedule. Bars say who's staying when the name is known.
 * With `onSelect`, each bar is a button (e.g. to open the booking). With `onAddBooking`, each day with a night free at
 * one of `propertyIds` is a button that adds a booking from it: it tints on hover with a "+ Add" hint, and a
 * day guests leave that morning (free from the afternoon) shows a faint wash over its free afternoon half, which
 * lights up instead ("+ Check-in"). Fully booked days don't respond. `roomy` is the full-page size: taller days,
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
  propertyIds = [],
  onAddBooking,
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
  /** The properties on the calendar, for which nights are still free. */
  propertyIds?: readonly string[];
  /** Add a booking checking in on `date`; `free` are the properties with that night free. */
  onAddBooking?: (date: string, free: string[]) => void;
}) {
  const weekStartsOn = useWeekStart();
  const weeks = monthGrid(month, stays, weekStartsOn);
  const checkouts = checkoutsByDay(month, stays);

  return (
    // Hover cards on the bars: after the browser tooltip's usual pause; once one shows, the next opens at once.
    <Tooltip.Provider delayDuration={500} skipDelayDuration={300}>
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
              {week.days.map((day, di) => {
                const free = onAddBooking && day ? freeOnNight(stays, propertyIds, day) : [];
                const addable = day !== null && free.length > 0;
                // Guests leave that morning: the night is free, the morning isn't.
                const turnover = addable && checkouts.has(day);
                const Cell = addable ? 'button' : 'div';
                return (
                  <Cell
                    key={di}
                    {...(addable
                      ? {
                          type: 'button' as const,
                          onClick: () => onAddBooking!(day, free),
                          'aria-label': `Add a booking from ${longDay(day)}${turnover ? ', after a check-out that morning' : ''}`,
                        }
                      : {})}
                    className={cx(
                      '@container/day relative flex flex-col gap-1 border-r border-line-soft px-2.5 pt-2 text-left last:border-r-0',
                      // Days outside the month: softly hatched.
                      !day
                        ? 'bg-ground/50 bg-[repeating-linear-gradient(135deg,transparent_0_7px,var(--color-line-soft)_7px_8px)]'
                        : roomy && day === today
                          ? 'bg-sky-tint/30'
                          : roomy && isWeekend(di, weekStartsOn) && 'bg-ground/45',
                      addable &&
                        'group/day cursor-pointer outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset',
                      addable && !turnover && 'transition-colors duration-200 hover:bg-sky-tint/50',
                    )}
                    style={{ minHeight: (roomy ? 92 : 64) + week.lanes * (BAR_H + BAR_GAP) }}
                  >
                    {turnover && (
                      // The free afternoon: a faint wash from midday, lit on hover.
                      <span
                        aria-hidden
                        className="pointer-events-none absolute inset-y-0 right-0 left-1/2 bg-linear-to-r from-sky-tint/0 to-sky-tint/45 transition-colors duration-200 group-hover/day:bg-sky-tint/60"
                      />
                    )}
                    {day && (
                      <span
                        className={cx(
                          'figure relative grid size-7 place-items-center rounded-full text-sm',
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
                    {addable && (
                      <span
                        aria-hidden
                        className="pointer-events-none absolute top-2.5 right-2 inline-flex items-center gap-0.5 rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold text-primary opacity-0 shadow-xs ring-1 ring-primary/30 transition-[opacity,translate] duration-200 group-hover/day:opacity-100 group-focus-visible/day:opacity-100 motion-safe:translate-y-0.5 motion-safe:group-hover/day:translate-y-0"
                      >
                        <Plus className="size-3" strokeWidth={2.5} />
                        {/* Just the "+" in narrow days, clear of the date. */}
                        <span className="hidden @[6.5rem]/day:inline">{turnover ? 'Check-in' : 'Add'}</span>
                      </span>
                    )}
                    {day && (
                      // The bars' lanes (drawn over the week, below the date): the clean chip flows under them, so it never
                      // overlaps a bar, and the day grows to fit when it must (compact calendars).
                      <span
                        aria-hidden
                        data-lanes
                        className="pointer-events-none shrink-0"
                        style={{ height: week.lanes * (BAR_H + BAR_GAP) }}
                      />
                    )}
                    {showCleans && day && checkouts.has(day) && (
                      // A compact chip, in the blue the Arrivals and Departures list uses for check-out and clean.
                      <span className="relative mt-auto mb-1.5 inline-flex items-center gap-1 self-start rounded-full bg-surface py-0.5 pr-2.5 pl-1 text-xs font-semibold text-primary shadow-xs ring-1 ring-line">
                        <CleanMark size="chip" />
                        Clean{checkouts.get(day)! > 1 ? ` ×${checkouts.get(day)}` : ''}
                      </span>
                    )}
                  </Cell>
                );
              })}
              {week.segments.map((seg) => {
                const style = stayStyle(seg.stay);
                const property = propertyNames.get(seg.stay.propertyId) ?? '';
                const label = `${showProperty ? `${monogram(property)} · ` : ''}${barLabel(seg.stay)}`;
                const description = `${showProperty ? `${property}: ` : ''}${barLabel(seg.stay)}, ${style.label}, ${shortDate(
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
                  <StayTooltip key={seg.stay.id} stay={seg.stay} property={showProperty ? property : undefined}>
                    <Bar
                      data-stay={seg.stay.id}
                      {...(onSelect
                        ? { type: 'button' as const, onClick: () => onSelect(seg.stay.id), 'aria-label': description }
                        : {})}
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
                      {/* The words in ink on every colour (blocked nights stay grey, like their stripes). */}
                      <span
                        className={cx(
                          'relative min-w-0 truncate',
                          seg.stay.kind === 'BLOCK' ? 'text-muted' : 'text-ink',
                        )}
                      >
                        {showLabel ? label : ''}
                      </span>
                    </Bar>
                  </StayTooltip>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </Tooltip.Provider>
  );
}

/** "Thursday, November 12", for a day's button label. */
const longDay = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-CA', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });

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
