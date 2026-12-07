import type { Booking } from '../../lib/api-types';
import { User } from 'lucide-react';
import { initial } from '../../lib/bookings';
import { stayStyle } from '../../lib/calendar';
import { cx } from '../../lib/cx';
import { Pill } from '../ui/pill';

const MONTH = new Intl.DateTimeFormat('en-CA', { month: 'short', timeZone: 'UTC' });

/** A small calendar leaf for the check-in date: a deep-blue month band ("OCT") over the day ("10"). */
export function DateBadge({ date }: { date: string }) {
  return (
    <span
      aria-hidden
      className="grid w-12 shrink-0 overflow-hidden rounded-xl border border-line bg-surface text-center shadow-[0_1px_2px_rgb(0_0_0/0.06)]"
    >
      <span className="bg-primary py-[3px] text-[9.5px] leading-none font-bold tracking-[0.12em] text-primary-ink uppercase">
        {MONTH.format(new Date(`${date}T00:00:00Z`))}
      </span>
      <span className="figure py-1 text-lg leading-none font-bold text-ink">{Number(date.slice(8))}</span>
    </span>
  );
}

/**
 * The guest's initial in their channel's colours (as on the calendar), or a person when there's no name (a stay that
 * came in from a calendar feed); owner stays and blocks get theirs.
 */
export function GuestAvatar({ booking }: { booking: Pick<Booking, 'kind' | 'channel' | 'guestName'> }) {
  const unnamed = booking.kind === 'GUEST' && !booking.guestName?.trim();
  const letter = booking.kind === 'GUEST' ? initial(booking.guestName) : booking.kind === 'OWNER_STAY' ? 'O' : '–';
  return (
    <span
      aria-hidden
      className={cx('grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold', stayStyle(booking).bar)}
    >
      {unnamed ? <User className="size-4" /> : letter}
    </span>
  );
}

/** Where the guest booked, in the calendar's colours. */
export function ChannelPill({ booking }: { booking: Pick<Booking, 'kind' | 'channel'> }) {
  const style = stayStyle(booking);
  return <Pill tone={style.tone}>{style.label}</Pill>;
}
