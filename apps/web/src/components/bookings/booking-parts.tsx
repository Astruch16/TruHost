import type { Booking } from '../../lib/api-types';
import { User } from 'lucide-react';
import { initial, PHASE_LABELS, STAY_PHASES, type StayPhase } from '../../lib/bookings';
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

const STAGE_FILL: Record<StayPhase, string> = {
  UPCOMING: 'bg-blue-mid',
  IN_HOUSE: 'bg-sky-mid',
  CHECKED_OUT: 'bg-green-deep',
};
const STAGE_TEXT: Record<StayPhase, string> = {
  UPCOMING: 'text-blue-deep',
  IN_HOUSE: 'text-sky-deep',
  CHECKED_OUT: 'text-green-deep',
};

/**
 * Where a stay stands, as a stage bar like the supplies' level bar: three pill segments that fill as the stay moves
 * on (upcoming one, in house two, checked out all three), in the stage's colour, under the stage's name. A cancelled
 * stay has three dashed, empty segments.
 */
export function StayStage({ phase, cancelled = false }: { phase: StayPhase; cancelled?: boolean }) {
  const reached = STAY_PHASES.indexOf(phase);
  return (
    <span className="flex w-24 flex-col gap-1.5">
      <span className="flex">
        <span className={cx('text-xs leading-none font-semibold', cancelled ? 'text-muted' : STAGE_TEXT[phase])}>
          {cancelled ? 'Cancelled' : PHASE_LABELS[phase]}
        </span>
        {!cancelled && (
          <span className="sr-only">
            : stage {reached + 1} of {STAY_PHASES.length}
          </span>
        )}
      </span>
      <span aria-hidden className="grid grid-cols-3 gap-1">
        {STAY_PHASES.map((p, i) => (
          <span
            key={p}
            data-filled={!cancelled && i <= reached}
            className={cx(
              'h-1.5 overflow-hidden rounded-full',
              cancelled ? 'border border-dashed border-line' : 'bg-ink/[0.07]',
            )}
          >
            {!cancelled && i <= reached && (
              <span
                className={cx(
                  'block h-full rounded-full bg-linear-to-b from-white/25 to-transparent',
                  STAGE_FILL[phase],
                )}
              />
            )}
          </span>
        ))}
      </span>
    </span>
  );
}
