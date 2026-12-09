import type { ReactNode } from 'react';
import * as Tooltip from '@radix-ui/react-tooltip';
import { ArrowRight } from 'lucide-react';
import { barLabel, stayStyle, type CalendarStay } from '../../lib/calendar';
import { cx } from '../../lib/cx';
import { formatDay } from '../../lib/dates';

/**
 * What a stay's bar says on hover (or keyboard focus), as a small card above it: who (the guest, or the kind of stay),
 * its nights and channel beside the channel's colour, and the days in and out; the property too on a calendar of
 * several. After the same short pause as the browser's own tooltip it replaced; once one shows, the next bar's opens
 * at once (MonthCalendar's provider). Drawn in a portal above dialogs, so the calendar's scrolling grid doesn't clip it.
 */
export function StayTooltip({
  stay,
  property,
  children,
}: {
  stay: CalendarStay;
  /** On a calendar of several properties. */
  property?: string;
  children: ReactNode;
}) {
  const style = stayStyle(stay);
  const name = stay.kind === 'GUEST' ? stay.guestName?.trim() || 'Guest' : barLabel(stay);
  const nights = `${stay.nights} Night${stay.nights === 1 ? '' : 's'}`;
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          side="top"
          sideOffset={6}
          collisionPadding={12}
          className="z-[60] w-max max-w-64 rounded-control bg-surface px-3.5 py-3 text-sm shadow-[0_12px_32px_-12px_rgb(26_29_33/0.35),0_2px_6px_rgb(26_29_33/0.08)] ring-1 ring-line animate-pop-in"
        >
          {property && <p className="mb-1 text-[11px] font-bold tracking-[0.08em] text-muted uppercase">{property}</p>}
          <p className="flex items-center gap-2 font-bold text-ink">
            {/* The bar's colour, as the calendar key shows it. */}
            <span aria-hidden className={cx('size-3 shrink-0 rounded-full border', style.bar, style.edge)} />
            <span className="min-w-0 truncate">{name}</span>
          </p>
          <p className="mt-0.5 text-muted">
            <span className="figure">{nights}</span> · {style.label}
          </p>
          <p className="figure mt-2 flex items-center gap-1.5 border-t border-line-soft pt-2 font-medium text-ink">
            {formatDay(stay.checkInDate)}
            <ArrowRight aria-hidden className="size-3.5 text-muted" />
            {formatDay(stay.checkOutDate)}
          </p>
          <Tooltip.Arrow width={12} height={6} className="fill-surface" />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
