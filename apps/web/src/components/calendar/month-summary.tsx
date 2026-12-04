import type { Dashboard } from '../../lib/api-types';
import { afterStay, type AgendaEvent, nextEvent, stayLabel } from '../../lib/calendar';
import { formatOccupancy } from '../../lib/format';
import { shortDate } from '../../lib/months';
import { KpiCard, KpiOf } from '../dashboard/kpi-card';
import { DayMarks, NightsStrip, StaysBar } from '../dashboard/kpi-charts';

type Agenda = { date: string; events: AgendaEvent[] }[];

/**
 * The month at a glance, above the calendar: nights booked and guest stays (from the API's reporting), and how many
 * check-ins and cleans the month holds, with the next of each. Same tiles as the dashboard's. Hovering a chart's
 * segment shows its day (or stay) and what's on it; with `propertyNames` (several properties), each names its property.
 */
export function MonthSummary({
  month,
  kpis,
  agenda,
  today,
  propertyNames,
}: {
  month: string;
  kpis: Dashboard['kpis'];
  agenda: Agenda;
  today: string;
  propertyNames?: Map<string, string>;
}) {
  const days = daysInMonth(month);
  const count = (type: AgendaEvent['type']) =>
    agenda.reduce((n, d) => n + d.events.filter((e) => e.type === type).length, 0);
  // Each day's events of one type, a line each: who (or what), and the property across several.
  const marks = (type: AgendaEvent['type']) => {
    const byDay = new Map(agenda.map((d) => [Number(d.date.slice(8)), d.events.filter((e) => e.type === type)]));
    return Array.from({ length: days }, (_, i) =>
      (byDay.get(i + 1) ?? []).map(({ stay }) => {
        const what =
          type === 'CHECK_IN'
            ? stayLabel(stay)
            : [stay.kind === 'GUEST' ? stay.guestName?.trim() : null, afterStay(stay)].filter(Boolean).join(' · ');
        const property = propertyNames?.get(stay.propertyId);
        return property ? `${property}: ${what}` : what;
      }),
    );
  };
  const next = (type: AgendaEvent['type']) => {
    const date = nextEvent(agenda, type, today);
    if (date === today) return <strong className="text-ink">Today</strong>;
    if (date)
      return (
        <>
          Next <strong className="text-ink">{shortDate(date)}</strong>
        </>
      );
    return month < today.slice(0, 7) ? 'All done' : 'None still to come';
  };

  return (
    <div className="grid grid-cols-2 gap-3 @2xl/content:grid-cols-4 @2xl/content:gap-4">
      <KpiCard
        label="Nights booked"
        value={<KpiOf value={kpis.nightsBooked} of={kpis.availableNights} />}
        support={
          kpis.occupancyBps === null ? (
            'No nights available'
          ) : (
            <>
              <strong className="text-ink">{formatOccupancy(kpis.occupancyBps)}</strong> occupancy
            </>
          )
        }
        chart={<NightsStrip month={month} nightsByDay={kpis.nightsByDay} />}
      />
      <KpiCard
        label="Guest stays"
        value={kpis.stays}
        support={
          kpis.incompleteBookings > 0 ? (
            <>
              <strong className="text-ink">{kpis.incompleteBookings}</strong> waiting on payout
            </>
          ) : kpis.stays > 0 ? (
            'All payouts entered'
          ) : (
            'None yet'
          )
        }
        chart={<StaysBar stays={kpis.grossByStay} propertyNames={propertyNames} />}
      />
      <KpiCard
        label="Check-ins"
        value={count('CHECK_IN')}
        support={next('CHECK_IN')}
        chart={<DayMarks month={month} days={marks('CHECK_IN')} color="var(--color-sky-mid)" none="No check-ins" />}
      />
      <KpiCard
        label="Cleans to schedule"
        value={count('CHECK_OUT')}
        support={next('CHECK_OUT')}
        chart={<DayMarks month={month} days={marks('CHECK_OUT')} color="var(--color-amber-mid)" none="No cleans" />}
      />
    </div>
  );
}

function daysInMonth(month: string): number {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y!, m!, 0)).getUTCDate();
}
