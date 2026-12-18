import { useState, type ReactNode } from 'react';
import { cx } from '../../lib/cx';
import { afterStay, sentence } from '../../lib/calendar';
import { dayLabel } from '../../lib/dashboard-format';
import { cardLinkStyles } from '../../lib/styles';
import { byProperty, readUpcomingSort, saveUpcomingSort, type UpcomingSort } from '../../lib/upcoming';
import { ComingUpIllustration } from '../illustrations/coming-up';
import { AnimatedHeight } from '../ui/animated-height';
import { Card } from '../ui/card';
import { CardLinkLabel } from '../ui/card-link';
import { EmptyState } from '../ui/empty-state';
import { PillTabs } from '../ui/pill-tabs';
import { CalendarLink } from './calendar-link';

export interface UpcomingItem {
  type: 'CHECK_IN' | 'CHECK_OUT';
  date: string;
  bookingId: string;
  propertyName: string;
  kind: 'GUEST' | 'OWNER_STAY' | 'BLOCK';
  nights: number;
  guestName: string | null;
}

const SORTS = [
  { key: 'date', label: 'Date' },
  { key: 'property', label: 'Property' },
] as const satisfies readonly { key: UpcomingSort; label: string }[];

const EVENT = { CHECK_IN: 'Check-in', CHECK_OUT: 'Check-out and clean' } as const;
// Blue for arrivals, gold for check-outs and their cleans: they read apart at dot size.
const DOT = { CHECK_IN: 'bg-sky-mid', CHECK_OUT: 'bg-amber-mid' } as const;
const EVENT_TEXT = { CHECK_IN: 'text-sky-deep', CHECK_OUT: 'text-amber-deep' } as const;

/**
 * The line under an event. A check-in gives the stay that's starting ("Maya · 6 nights"); a check-out is one day, so
 * it says what it ends ("Maya · after a 6-night stay"), never "6 nights" as if the clean took that long.
 */
const stayLine = (e: UpcomingItem) =>
  (e.type === 'CHECK_OUT'
    ? [e.kind === 'GUEST' ? e.guestName : null, afterStay(e)]
    : [e.kind === 'OWNER_STAY' ? 'Owner stay' : e.guestName, `${e.nights} night${e.nights === 1 ? '' : 's'}`]
  )
    .filter(Boolean)
    .join(' · ');

/**
 * Next 14 days of check-ins and check-outs (at most 8), with a link to the full calendar. Across several properties
 * each row is headed by its property, and they can be listed by date or grouped by property (remembered in this
 * browser). For one property, each row is headed by what happens.
 */
export function ComingUp({
  items,
  total,
  showProperty,
}: {
  items: UpcomingItem[];
  total: number;
  showProperty: boolean;
}) {
  const [sort, setSort] = useState<UpcomingSort>(readUpcomingSort);
  // Counts the switches, so the list fades in when re-sorted (but not when the dashboard first loads).
  const [switches, setSwitches] = useState(0);
  const choose = (next: UpcomingSort) => {
    if (next === sort) return;
    setSort(next);
    setSwitches((n) => n + 1);
    saveUpcomingSort(next);
  };
  const sorter = showProperty && items.length > 0 && (
    <PillTabs label="Sort" options={SORTS} value={sort} onChange={choose} />
  );
  return (
    <Card
      title="Coming Up"
      description="Next 14 days"
      link={
        <CalendarLink className={cardLinkStyles}>
          <CardLinkLabel>Full Calendar</CardLinkLabel>
        </CalendarLink>
      }
      actions={sorter || undefined}
    >
      {items.length === 0 ? (
        <EmptyState size="compact" illustration={<ComingUpIllustration />} title="Nothing in the next 14 days">
          Check-ins and check-outs will be listed here as they're booked.
        </EmptyState>
      ) : (
        // Re-sorting fades the new order in while the card's height glides to fit it.
        <AnimatedHeight>
          <div key={switches} className={switches > 0 ? 'animate-rise-in' : undefined}>
            {!showProperty ? (
              <ul className="flex flex-col divide-y divide-line-soft">
                {items.map((e) => (
                  <Row
                    key={`${e.bookingId}-${e.type}`}
                    event={e}
                    title={EVENT[e.type]}
                    detail={sentence(stayLine(e))}
                  />
                ))}
              </ul>
            ) : sort === 'date' ? (
              <ul aria-label="By date" className="flex flex-col divide-y divide-line-soft">
                {items.map((e) => (
                  <Row
                    key={`${e.bookingId}-${e.type}`}
                    event={e}
                    title={e.propertyName}
                    detail={
                      <>
                        <span className={cx('font-medium', EVENT_TEXT[e.type])}>{EVENT[e.type]}</span> · {stayLine(e)}
                      </>
                    }
                  />
                ))}
              </ul>
            ) : (
              <div className="flex flex-col gap-3.5">
                {byProperty(items).map((group, g) => (
                  <section
                    key={group.property}
                    aria-labelledby={`cu-${g}`}
                    className="border-t border-line-soft pt-3.5 first:border-t-0 first:pt-0"
                  >
                    <h3 id={`cu-${g}`} className="text-base font-semibold text-ink">
                      {group.property}
                    </h3>
                    <ul className="mt-1 flex flex-col">
                      {group.items.map((e) => (
                        <Row
                          key={`${e.bookingId}-${e.type}`}
                          event={e}
                          title={EVENT[e.type]}
                          detail={sentence(stayLine(e))}
                          compact
                        />
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </div>
        </AnimatedHeight>
      )}
      {total > items.length && (
        <p className="mt-3 text-sm text-muted">
          +{total - items.length} more in the{' '}
          <CalendarLink className="font-semibold text-primary link-underline">full calendar</CalendarLink>.
        </p>
      )}
    </Card>
  );
}

/** One check-in or check-out: its dot, a title and a line under it, and the day. */
function Row({
  event: e,
  title,
  detail,
  compact = false,
}: {
  event: UpcomingItem;
  title: string;
  detail: ReactNode;
  compact?: boolean;
}) {
  return (
    <li className={cx('flex items-start gap-3', compact ? 'py-2' : 'py-3 first:pt-0 last:pb-0')}>
      <span aria-hidden className={cx('mt-1.5 size-2.5 shrink-0 rounded-full', DOT[e.type])} />
      <div className="min-w-0 flex-1">
        <p className={cx('truncate text-ink', compact ? 'text-sm font-medium' : 'font-semibold')}>{title}</p>
        <p className="text-sm text-pretty text-muted">{detail}</p>
      </div>
      <span className="figure shrink-0 text-sm text-muted">{dayLabel(e.date)}</span>
    </li>
  );
}
