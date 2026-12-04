import { useEffect, useRef, useState } from 'react';
import { afterStay, sentence, stayLabel, stayStyle, type AgendaEvent } from '../../lib/calendar';
import { cx } from '../../lib/cx';
import { channelLabel } from '../../lib/format';
import { StaySwatch } from '../dashboard/month-calendar';
import { BookingsIllustration } from '../illustrations/bookings';
import { Card } from '../ui/card';
import { EmptyState } from '../ui/empty-state';
import { Pill } from '../ui/pill';
import { Select } from '../ui/select';

const DAY_HEADING = new Intl.DateTimeFormat('en-CA', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

/**
 * The month's arrivals and departures, day by day, beside the calendar. Today is marked and days gone by are quieter.
 * With `onSelect`, each one opens its booking. Each item has its stay's channel colour as a dot, and says check-in (green)
 * or check-out and clean (blue). Across several properties, each item leads with its property's name in bold, and a
 * dropdown narrows the list (only the list) to one property.
 */
export function MonthAgenda({
  month,
  agenda,
  today,
  propertyNames,
  showProperty,
  onSelect,
  className,
}: {
  month: string;
  agenda: { date: string; events: AgendaEvent[] }[];
  today: string;
  propertyNames: Map<string, string>;
  showProperty: boolean;
  onSelect?: (stayId: string) => void;
  className?: string;
}) {
  const monthName = new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-CA', { month: 'long', timeZone: 'UTC' });
  // "" is every property.
  const [propertyId, setPropertyId] = useState('');
  const filtering = showProperty && propertyId !== '';
  const days = filtering
    ? agenda
        .map((d) => ({ ...d, events: d.events.filter((e) => e.stay.propertyId === propertyId) }))
        .filter((d) => d.events.length > 0)
    : agenda;
  // Where the list scrolls (wide screens), open it at today (or the next day with anything on), not the 1st.
  const list = useRef<HTMLOListElement>(null);
  const firstUpcoming = days.find((d) => d.date >= today)?.date;
  useEffect(() => {
    const el = list.current;
    const target = firstUpcoming && el?.querySelector<HTMLElement>(`[data-date="${firstUpcoming}"]`);
    if (el && target) el.scrollTop = target.offsetTop - el.offsetTop;
  }, [firstUpcoming, month]);
  return (
    <Card
      title="Arrivals and Departures"
      description={`Who’s coming and going in ${monthName}.`}
      actions={
        showProperty && propertyNames.size > 1 ? (
          // Select fills its box (it carries w-full), so the box sets the width.
          <div className="w-56">
            <Select
              aria-label="Show arrivals and departures for"
              value={propertyId}
              onValueChange={setPropertyId}
              options={[
                { value: '', label: 'All properties' },
                ...[...propertyNames]
                  .sort(([, a], [, b]) => a.localeCompare(b))
                  .map(([id, name]) => ({ value: id, label: name })),
              ]}
            />
          </div>
        ) : null
      }
      // A column: the list takes what's left under the header, so a card given a height (beside the calendar) scrolls
      // its list rather than growing.
      className={cx('flex flex-col', className)}
    >
      {days.length === 0 ? (
        <EmptyState size="compact" illustration={<BookingsIllustration />} title="Nobody coming or going">
          {filtering
            ? `No check-ins or check-outs at ${propertyNames.get(propertyId) ?? 'this property'} this month yet.`
            : 'No check-ins or check-outs this month yet.'}
        </EmptyState>
      ) : (
        <ol
          ref={list}
          // Fades out along the bottom, so a list that scrolls shows there's more; the padding lets the last item
          // scroll clear of the fade.
          className="scroll-area -mr-2 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pr-2 pb-6 [mask-image:linear-gradient(to_bottom,black_calc(100%-2rem),transparent)]"
        >
          {days.map(({ date, events }) => (
            <li key={date} data-date={date} className={cx(date < today && 'opacity-60')}>
              <h3 className="mb-1.5 flex items-center gap-2 text-xs font-semibold tracking-[0.06em] text-muted uppercase">
                {DAY_HEADING.format(new Date(`${date}T00:00:00Z`))}
                {date === today && <Pill tone="sky">Today</Pill>}
              </h3>
              <ul className="flex flex-col gap-1">
                {events.map((event) => (
                  <li key={`${event.type}-${event.stay.id}`}>
                    <AgendaItem
                      event={event}
                      property={showProperty ? (propertyNames.get(event.stay.propertyId) ?? null) : null}
                      onSelect={onSelect}
                    />
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

function AgendaItem({
  event,
  property,
  onSelect,
}: {
  event: AgendaEvent;
  property: string | null;
  onSelect?: (stayId: string) => void;
}) {
  const { stay } = event;
  const checkIn = event.type === 'CHECK_IN';
  // A check-out is one day: it says what it ends ("Andrew · after an 8-night stay"), not the nights.
  const what = checkIn
    ? stayLabel(stay)
    : [stay.kind === 'GUEST' ? stay.guestName?.trim() : null, afterStay(stay)].filter(Boolean).join(' · ');
  const detail = sentence(
    [what, stay.kind === 'GUEST' ? channelLabel(stay.channel) : null].filter(Boolean).join(' · '),
  );
  const body = (
    <>
      {/* The stay's channel colour, as on the calendar, level with the first line. */}
      <span className="flex h-5 w-3.5 shrink-0 items-center">
        <StaySwatch style={stayStyle(stay)} shape="dot" />
      </span>
      <span className="min-w-0 flex-1">
        {property && <span className="block truncate text-sm font-bold text-ink">{property}</span>}
        {/* In and out each have their own colour (green, blue), apart from every channel's. */}
        <span
          data-event={event.type}
          className={cx('block text-sm font-semibold', checkIn ? 'text-green-deep' : 'text-primary')}
        >
          {checkIn ? 'Check-in' : 'Check-out and clean'}
        </span>{' '}
        <span className="block text-sm text-pretty text-muted">{detail}</span>
      </span>
    </>
  );
  const className = 'flex w-full items-start gap-3 rounded-control px-2 py-1.5 text-left';
  return onSelect ? (
    <button
      type="button"
      onClick={() => onSelect(stay.id)}
      className={cx(className, 'transition-colors hover:bg-ground focus-visible:bg-ground')}
    >
      {body}
    </button>
  ) : (
    <div className={className}>{body}</div>
  );
}
