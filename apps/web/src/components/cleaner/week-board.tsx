import type { CSSProperties } from 'react';
import { Link } from '@tanstack/react-router';
import { type CleanSummary } from '@truhost/shared';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cleanOccasion, propertyColorValue } from '../../lib/cleans';
import { cx } from '../../lib/cx';
import { dayLabel } from '../../lib/dashboard-format';
import { addDays } from '../../lib/dates';
import { shortDate } from '../../lib/months';
import { useStepDirection } from '../../lib/motion';
import { formatTime } from '../../lib/my-properties';
import { dayNumberStyles, sheenStyles, todayBeadStyles } from '../../lib/styles';
import { AnimatedHeight } from '../ui/animated-height';
import { ToyIcon } from '../ui/toy-icon';
import { CleanStatusPill } from './clean-status-pill';

/**
 * One week of a cleaner's cleans, a day to a column, moved through a week at a time, so the page stays the same size
 * however many cleans are booked ahead. Each clean is a compact tile topped in its property's colour, with when the
 * place is free and when it must be ready. Below 42rem of its own width, the week becomes a list of its days (those
 * with cleans, and a day picked on the calendar). A new week slides in from the side it moved towards, and while it
 * loads the one on screen stays, dimmed.
 */
export function WeekBoard({
  days,
  shownDays = days,
  currentStart,
  cleans,
  colors,
  today,
  highlight,
  onWeek,
  loading = false,
  filters,
}: {
  /** The week chosen: its title and range. */
  days: string[];
  /** The week whose cleans are on screen: the one before, while the chosen week loads. */
  shownDays?: string[];
  /** The first day of the current week. */
  currentStart: string;
  cleans: readonly CleanSummary[];
  colors: Map<string, string>;
  today: string;
  /** A day picked on the calendar. */
  highlight: string | null;
  /** -1 for the week before, 1 for the next, 0 back to this week. */
  onWeek: (delta: -1 | 0 | 1) => void;
  loading?: boolean;
  filters?: React.ReactNode;
}) {
  const first = days[0]!;
  const last = days[6]!;
  const thisWeek = first === currentStart;
  const total = cleans.filter((c) => c.status !== 'CANCELLED').length;
  const direction = useStepDirection(shownDays[0]!);
  const range = `${shortDate(first)} – ${first.slice(0, 7) === last.slice(0, 7) ? last.slice(8).replace(/^0/, '') : shortDate(last)}`;
  return (
    <section
      aria-labelledby="week-board"
      className="@container/board min-w-0 rounded-card bg-surface shadow-card p-4 @2xl/content:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="week-board"
            className="font-display text-[1.375rem] leading-tight font-semibold tracking-[-0.01em] text-ink"
          >
            {first === currentStart
              ? 'This Week'
              : first === addDays(currentStart, 7)
                ? 'Next Week'
                : first === addDays(currentStart, -7)
                  ? 'Last Week'
                  : `Week of ${shortDate(first)}`}
          </h2>
          <p className="text-sm text-muted">
            {range} · {total} {total === 1 ? 'clean' : 'cleans'}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {!thisWeek && (
            <button
              type="button"
              onClick={() => onWeek(0)}
              className="min-h-9 btn-motion btn-depth relative rounded-full border border-line bg-surface px-3.5 text-sm font-semibold text-ink hover:bg-ground active:bg-line-soft"
            >
              This Week
            </button>
          )}
          <button
            type="button"
            aria-label="Week before"
            onClick={() => onWeek(-1)}
            className="btn-motion btn-depth relative grid size-9 place-items-center rounded-full border border-line bg-surface text-ink hover:bg-ground active:bg-line-soft"
          >
            <ChevronLeft aria-hidden className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Week after"
            onClick={() => onWeek(1)}
            className="btn-motion btn-depth relative grid size-9 place-items-center rounded-full border border-line bg-surface text-ink hover:bg-ground active:bg-line-soft"
          >
            <ChevronRight aria-hidden className="size-4" />
          </button>
        </div>
      </div>
      {filters}

      {/* The height glides between busier and quieter weeks (instant under reduced motion). */}
      <AnimatedHeight className="mt-5">
        <ol
          key={shownDays[0]}
          data-week={shownDays[0]}
          aria-busy={loading || undefined}
          className={cx(
            'flex flex-col gap-3 transition-opacity duration-200 @2xl/board:grid @2xl/board:grid-cols-7 @2xl/board:gap-2',
            loading && 'pointer-events-none opacity-55',
            direction > 0 && 'animate-slide-from-right',
            direction < 0 && 'animate-slide-from-left',
          )}
        >
          {shownDays.map((day) => {
            const here = cleans.filter((c) => c.scheduledDate === day);
            const [mon, num] = shortDate(day).split(' ');
            const weekday = dayLabel(day).split(',')[0];
            const isToday = day === today;
            return (
              <li
                key={day}
                aria-label={`${dayLabel(day)}: ${here.length ? `${here.length} clean${here.length === 1 ? '' : 's'}` : 'nothing'}`}
                className={cx(
                  // Narrow: a row per day (days without cleans stay out of the way). Wide: a column per day.
                  'grid grid-cols-[3.25rem_minmax(0,1fr)] gap-3 @2xl/board:flex @2xl/board:min-h-40 @2xl/board:flex-col @2xl/board:gap-2 @2xl/board:rounded-inner @2xl/board:p-1.5',
                  here.length === 0 && day !== highlight && '@max-2xl/board:hidden',
                  day === highlight &&
                    'rounded-inner bg-sky-tint/60 p-1.5 ring-1 ring-sky-deep/30 @2xl/board:bg-sky-tint/60 @2xl/board:ring-1 @2xl/board:ring-sky-deep/30',
                )}
              >
                <div className="pt-1 text-center @2xl/board:pt-0">
                  <p
                    className={cx(
                      'text-[11px] font-semibold tracking-[0.06em] uppercase',
                      isToday ? 'text-primary' : 'text-muted',
                    )}
                  >
                    {weekday}
                  </p>
                  <p
                    className={cx(
                      'mx-auto mt-0.5 grid size-9 place-items-center rounded-full text-lg leading-none font-bold',
                      isToday ? todayBeadStyles : 'text-ink',
                    )}
                  >
                    {isToday && <span aria-hidden className={cx(sheenStyles, 'rounded-full')} />}
                    <span className={dayNumberStyles}>{num}</span>
                  </p>
                  <p className="text-[10px] font-semibold text-muted uppercase @2xl/board:hidden">{mon}</p>
                </div>
                <ul className="flex flex-col gap-2">
                  {here.map((c) => (
                    <WeekTile key={c.id} clean={c} color={colors.get(c.property.id)} />
                  ))}
                  {here.length === 0 && (
                    <li
                      aria-hidden
                      className="hidden h-full min-h-24 rounded-inner border border-dashed border-line-soft @2xl/board:block"
                    />
                  )}
                  {/* A picked day with nothing on it, in the narrow list: say so. */}
                  {here.length === 0 && day === highlight && (
                    <li className="self-center text-sm text-muted @2xl/board:hidden">Nothing booked this day.</li>
                  )}
                </ul>
              </li>
            );
          })}
        </ol>
      </AnimatedHeight>
      {total === 0 && (
        <p className="mt-2 text-sm text-muted @2xl/board:mt-4 @2xl/board:text-center">Nothing scheduled this week.</p>
      )}
    </section>
  );
}

/**
 * A clean on the board, outlined in its property's colour with a faint wash of it at the top (as the calendar marks its
 * days): the property, when it's free and when it must be ready. A cancelled one is dashed and greyed. Opens the clean.
 * Its status (once started) sits centred under it, so tiles side by side keep the same height.
 */
function WeekTile({ clean: c, color }: { clean: CleanSummary; color?: string }) {
  const cancelled = c.status === 'CANCELLED';
  const unusual = c.kind === 'TURNOVER' && c.stay?.kind === 'GUEST' ? null : cleanOccasion(c);
  const until = c.window.until;
  return (
    <li className="flex flex-col items-center gap-1.5">
      <Link
        to="/cleaner/cleans/$cleanId"
        params={{ cleanId: c.id }}
        title={`${c.property.name}${unusual ? ` · ${unusual}` : ''}`}
        style={{ '--tile': propertyColorValue(color) } as CSSProperties}
        className={cx(
          'group block w-full rounded-inner border-[1.5px] transition-[border-color,box-shadow] hover:shadow-[0_4px_12px_rgb(16_20_18/0.07)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-deep',
          cancelled
            ? 'border-dashed border-line bg-surface opacity-55'
            : 'border-[color-mix(in_srgb,var(--tile)_70%,transparent)] bg-[linear-gradient(180deg,color-mix(in_srgb,var(--tile)_9%,var(--color-surface)),var(--color-surface)_75%)] hover:border-[var(--tile)]',
        )}
      >
        <span className="flex flex-col gap-1 px-2.5 pt-2 pb-2.5">
          <span
            className={cx(
              'line-clamp-2 text-sm leading-snug font-semibold text-ink',
              cancelled && 'line-through decoration-muted',
            )}
          >
            {c.property.name}
          </span>
          {unusual && <span className="text-[11px] font-semibold text-lavender-deep">{unusual}</span>}
          {cancelled ? (
            <span className="text-[11px] text-muted">Cancelled</span>
          ) : (
            <span className="flex flex-col gap-0.5 text-[11px] text-muted">
              {c.window.from.time && (
                <span className="inline-flex items-center gap-1">
                  <ToyIcon name="rooms/entry" size={14} tile={false} motion="none" />
                  {formatTime(c.window.from.time)}
                </span>
              )}
              <span className="inline-flex items-center gap-1 font-semibold text-ink">
                <ToyIcon name="details/check-in-out" size={14} tile={false} motion="none" />
                {until
                  ? `${until.date === c.scheduledDate ? '' : `${dayLabel(until.date).split(',')[0]} `}${until.time ? formatTime(until.time) : ''}`
                  : 'Open'}
              </span>
            </span>
          )}
        </span>
      </Link>
      {c.status !== 'SCHEDULED' && !cancelled && <CleanStatusPill status={c.status} />}
    </li>
  );
}
