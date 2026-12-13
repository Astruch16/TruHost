import type { CleanSummary } from '@truhost/shared';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { dayMarkStyle, propertyColorValue } from '../../lib/cleans';
import { cx } from '../../lib/cx';
import { dayLabel } from '../../lib/dashboard-format';
import { calendarDays } from '../../lib/dates';
import { useStepDirection } from '../../lib/motion';
import { addMonths, monthLabel } from '../../lib/months';
import { useWeekStart } from '../../lib/preferences';
import { dayNumberStyles, sheenStyles, todayBeadStyles } from '../../lib/styles';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/**
 * A cleaner's month at a glance: each day they clean is ringed and tinted in its property's colour (a slice each when
 * it has cleans at more than one, and a count when it has several), with a legend. Any day can be picked (again to
 * unpick) to show its week on the board; the week on the board is shaded. A new month slides in from the side it
 * moved towards, and while it loads the one on screen stays, dimmed. Cancelled cleans aren't marked.
 */
export function ScheduleCalendar({
  month,
  shownMonth = month,
  onMonthChange,
  week,
  cleans,
  colors,
  today,
  selected,
  onSelect,
  loading = false,
  daysOff,
  className,
}: {
  /** The month chosen: its title and arrows. */
  month: string;
  /** The month whose cleans are on screen: the one before, while the chosen month loads. */
  shownMonth?: string;
  onMonthChange: (month: string) => void;
  /** The first day of the week on the board, shaded. */
  week?: string;
  cleans: readonly CleanSummary[];
  colors: Map<string, string>;
  today: string;
  selected: string | null;
  onSelect: (day: string | null) => void;
  loading?: boolean;
  /** Approved time off: those days are shaded. */
  daysOff?: ReadonlySet<string>;
  className?: string;
}) {
  const weekStartsOn = useWeekStart();
  const days = calendarDays(shownMonth, weekStartsOn);
  const direction = useStepDirection(shownMonth);
  const byDay = new Map<string, CleanSummary[]>();
  for (const c of cleans) {
    if (c.status === 'CANCELLED') continue;
    byDay.set(c.scheduledDate, [...(byDay.get(c.scheduledDate) ?? []), c]);
  }
  const properties = [
    ...new Map(cleans.filter((c) => c.status !== 'CANCELLED').map((c) => [c.property.id, c.property])).values(),
  ].sort((a, b) => a.name.localeCompare(b.name));
  const heads = Array.from({ length: 7 }, (_, i) => (i + weekStartsOn) % 7);

  return (
    <section
      aria-labelledby="schedule-calendar"
      className={cx('flex flex-col rounded-card border border-line-soft bg-surface p-4 @2xl/content:p-5', className)}
      data-tour="cleaner-calendar"
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          aria-label="Previous month"
          onClick={() => onMonthChange(addMonths(month, -1))}
          className="grid size-9 place-items-center rounded-full text-ink transition-colors hover:bg-ground focus-visible:outline-2 focus-visible:outline-sky-deep"
        >
          <ChevronLeft aria-hidden className="size-4" />
        </button>
        <h2
          id="schedule-calendar"
          key={month}
          className={cx(
            'font-display text-lg leading-tight font-semibold tracking-[-0.01em] text-ink',
            direction > 0 && 'animate-slide-from-right',
            direction < 0 && 'animate-slide-from-left',
          )}
        >
          {monthLabel(month)}
        </h2>
        <button
          type="button"
          aria-label="Next month"
          onClick={() => onMonthChange(addMonths(month, 1))}
          className="grid size-9 place-items-center rounded-full text-ink transition-colors hover:bg-ground focus-visible:outline-2 focus-visible:outline-sky-deep"
        >
          <ChevronRight aria-hidden className="size-4" />
        </button>
      </div>

      <div
        role="grid"
        key={shownMonth}
        data-month={shownMonth}
        aria-label={`${monthLabel(shownMonth)}: the days you clean`}
        aria-busy={loading || undefined}
        className={cx(
          'mt-3 transition-opacity duration-200',
          loading && 'pointer-events-none opacity-55',
          direction > 0 && 'animate-slide-from-right',
          direction < 0 && 'animate-slide-from-left',
        )}
      >
        <div role="row" className="grid grid-cols-7 text-center">
          {heads.map((d) => (
            <span
              key={d}
              role="columnheader"
              aria-label={WEEKDAY_NAMES[d]}
              className="py-1 text-xs font-semibold text-muted"
            >
              {WEEKDAYS[d]}
            </span>
          ))}
        </div>
        {Array.from({ length: 6 }, (_, w) => (
          <div
            key={w}
            role="row"
            data-week={days[w * 7] === week || undefined}
            className={cx('grid grid-cols-7 rounded-inner', days[w * 7] === week && 'bg-sky-tint/45')}
          >
            {days.slice(w * 7, w * 7 + 7).map((day) => {
              const inMonth = day.startsWith(shownMonth);
              const here = byDay.get(day) ?? [];
              const isToday = day === today;
              const isSelected = day === selected;
              const off = daysOff?.has(day) ?? false;
              const label = `${dayLabel(day)}${off ? ', time off' : ''}${here.length ? `: ${here.length} clean${here.length === 1 ? '' : 's'} (${here.map((c) => c.property.name).join(', ')})` : ''}`;
              const tones = [...new Set(here.map((c) => propertyColorValue(colors.get(c.property.id))))];
              const body = (
                <span
                  data-mark={here.length > 0 || undefined}
                  style={here.length > 0 ? dayMarkStyle(tones, isToday) : undefined}
                  className={cx(
                    'relative grid size-9 place-items-center rounded-full text-sm',
                    isToday && 'font-bold text-primary-ink',
                    isToday && here.length === 0 && todayBeadStyles,
                    !isToday && here.length > 0 && 'font-semibold text-ink',
                    !isToday && here.length === 0 && (inMonth ? 'text-ink/70' : 'text-muted/50'),
                  )}
                >
                  {isToday && <span aria-hidden className={cx(sheenStyles, 'rounded-full')} />}
                  <span className={dayNumberStyles}>{Number(day.slice(8))}</span>
                  {/* Several cleans that day: how many. */}
                  {here.length > 1 && (
                    <span
                      aria-hidden
                      className="absolute -top-1 -right-1 grid size-4 place-items-center rounded-full bg-ink text-[9px] leading-none font-bold text-white ring-2 ring-surface"
                    >
                      {here.length}
                    </span>
                  )}
                </span>
              );
              return (
                <div
                  key={day}
                  role="gridcell"
                  aria-selected={isSelected || undefined}
                  className={cx('flex justify-center py-0.5', off && 'bg-lavender-tint/70')}
                >
                  <button
                    type="button"
                    aria-label={label}
                    aria-pressed={isSelected}
                    onClick={() => onSelect(isSelected ? null : day)}
                    className={cx(
                      'flex w-full max-w-11 cursor-pointer flex-col items-center rounded-inner py-1 transition-colors focus-visible:outline-2 focus-visible:outline-sky-deep',
                      isSelected ? 'bg-sky-tint ring-1 ring-sky-deep/40' : 'hover:bg-ground',
                      !inMonth && here.length > 0 && 'opacity-60',
                    )}
                  >
                    {body}
                  </button>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* Stretched beside taller cards, the legend stays at the foot. */}
      <div className="mt-auto">
        {properties.length > 0 && (
          <ul aria-label="Properties" className="mt-4 flex flex-col gap-1.5 border-t border-line-soft pt-3 text-sm">
            {properties.map((p) => (
              <li key={p.id} className="flex items-center gap-2 text-ink">
                <span
                  aria-hidden
                  style={dayMarkStyle([propertyColorValue(colors.get(p.id))])}
                  className="size-3.5 shrink-0 rounded-full"
                />
                <span className="truncate font-medium">{p.name}</span>
              </li>
            ))}
          </ul>
        )}
        {daysOff && daysOff.size > 0 && (
          <p className="mt-2 flex items-center gap-2 text-sm text-ink">
            <span aria-hidden className="h-2.5 w-4 shrink-0 rounded-[3px] bg-lavender-tint" />
            <span className="font-medium">Your time off</span>
          </p>
        )}
        <p className="mt-3 text-xs text-muted">Pick a day to see its week.</p>
      </div>
    </section>
  );
}
