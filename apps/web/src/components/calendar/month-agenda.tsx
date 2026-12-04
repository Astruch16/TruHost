import { useEffect, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
import { afterStay, sentence, stayLabel, stayStyle, type AgendaEvent } from '../../lib/calendar';
import { cx } from '../../lib/cx';
import { channelLabel } from '../../lib/format';
import { CleanMark } from '../dashboard/clean-mark';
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
 * With `onSelect`, each one opens its booking. Across several properties, each item names its property in a chip, and
 * a dropdown narrows the list (only the list) to one property.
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
      className={className}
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
          className="scroll-area -mr-2 flex flex-col gap-4 pr-2 @[68.75rem]/content:max-h-[min(44rem,70dvh)] @[68.75rem]/content:overflow-y-auto"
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
      {/* As on the calendar: a check-in is a little stay bar in its channel's colour, a check-out the clean mark. */}
      <span className="flex h-6 w-8 shrink-0 items-center justify-center">
        {checkIn ? <StaySwatch style={stayStyle(stay)} /> : <CleanMark size="sm" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-ink">{checkIn ? 'Check-in' : 'Check-out and clean'}</span>{' '}
        <span className="block text-sm text-pretty text-muted">{detail}</span>
        {property && (
          <span className="mt-1 inline-flex max-w-full items-center gap-1 rounded-full bg-sky-tint px-2 py-0.5 text-xs font-semibold text-sky-deep">
            <MapPin aria-hidden className="size-3 shrink-0" />
            <span className="truncate">{property}</span>
          </span>
        )}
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
