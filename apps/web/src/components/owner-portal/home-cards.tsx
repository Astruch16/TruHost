import { Link } from '@tanstack/react-router';
import type { OwnerHome, OwnerMonth } from '@truhost/shared';
import { ArrowDownRight, ArrowRight, ArrowUpRight, Moon } from 'lucide-react';
import { cx } from '../../lib/cx';
import { formatCents, splitCents } from '../../lib/money';
import { formatChange, formatPoints } from '../../lib/dashboard-format';
import { channelLabel, formatBps, formatOccupancy } from '../../lib/format';
import { buttonStyles, NIGHT_COLORS, sheenStyles, tintedBarStyle } from '../../lib/styles';
import { monthLabel, shortDate } from '../../lib/months';
import { barHeights, changeAmount, monthOnly, monthShort } from '../../lib/owner';
import { useMyGuide } from '../../lib/guide-context';
import { GUIDES } from '../../lib/guides';
import { Guide } from '../guide/guide';
import { ComingUpIllustration } from '../illustrations/coming-up';
import { RevenueIllustration } from '../illustrations/revenue';
import { Card } from '../ui/card';
import { KpiCard, KpiMoney, KpiOf, type KpiChange } from '../dashboard/kpi-card';
import { NightsStrip, ShareBar, StaysBar } from '../dashboard/kpi-charts';
import { EmptyState } from '../ui/empty-state';
import { MonthStepper } from '../ui/month-stepper';
import { Pill } from '../ui/pill';

/**
 * Earnings for the month the owner picks (the stepper): the released statement's figures when it's out, otherwise an
 * estimate from the stays booked, clearly marked. Before the first statement, it says when that arrives. A white card
 * like the rest of the portal's, holding the admin dashboard's KPI cards (with their small
 * charts and "vs" chips) for gross, the TruPlan fee, expenses and nights.
 */
export function MonthEarningsHero({
  month,
  onMonthChange,
  data,
  loading,
  firstStatementExpected,
}: {
  month: string;
  onMonthChange: (month: string) => void;
  data: OwnerMonth | undefined;
  loading: boolean;
  /** Set while nothing has been released yet: the month the first statement is due. */
  firstStatementExpected: string | null;
}) {
  const guide = useMyGuide();
  const m = data;
  const { whole, cents } = splitCents(m?.netCents ?? 0);
  const single = m?.statementIds.length === 1;
  const released = m && m.basis !== 'ESTIMATE';
  const chip = !m
    ? null
    : m.basis === 'RELEASED'
      ? `Released ${shortDate(m.releasedOn!)}`
      : m.basis === 'MIXED'
        ? `Released ${shortDate(m.releasedOn!)} · ${m.estimatedProperties} Estimated`
        : m.timing === 'CURRENT'
          ? 'In Progress · Estimated'
          : m.timing === 'FUTURE'
            ? 'Booked So Far · Estimated'
            : 'Not Released Yet · Estimated';
  return (
    <section
      aria-labelledby="month-earnings"
      data-tour="owner-month"
      className="rounded-card bg-surface shadow-card p-5 text-ink @2xl/content:p-6 @[100rem]/content:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="month-earnings" className="text-sm font-bold tracking-[0.12em] text-muted uppercase">
            {monthLabel(month)} {released ? 'statement' : 'earnings'}
          </h2>
          {chip && <Pill tone={released ? 'sky' : 'amber'}>{chip}</Pill>}
        </div>
        <MonthStepper month={month} onChange={onMonthChange} />
      </div>
      <div className={cx('transition-opacity', loading && 'opacity-60')} aria-busy={loading || undefined}>
        {/* Clear of the heading row above, and a little room before the figure so the label doesn't touch it. */}
        <p className="mt-5 text-sm font-semibold text-muted">{released ? 'Net Revenue' : 'Estimated Net Revenue'}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="figure text-[2.75rem] leading-none font-bold tracking-[-0.03em] text-ink @2xl/content:text-[3.5rem]">
            {m ? (
              <>
                {whole}
                <span className="text-[0.5em] text-muted">{cents}</span>
              </>
            ) : (
              <span className="inline-block h-12 w-56 animate-pulse rounded-lg bg-ink/5" />
            )}
          </p>
          {m && <NetChange cents={m.change.changeCents} vs={monthShort(m.change.month)} />}
        </div>
        {m && m.adjustmentsCents !== 0 && (
          <p className="mt-2 text-sm text-muted">
            Includes <strong className="figure text-ink">{changeAmount(m.adjustmentsCents)}</strong> in adjustments
          </p>
        )}
        {m && <MonthKpis m={m} />}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {m && m.statementIds.length > 0 ? (
            <Link
              to={single ? '/owner/statements/$statementId' : '/owner/statements'}
              params={single ? { statementId: m.statementIds[0]! } : undefined}
              className={buttonStyles()}
            >
              View Statement
            </Link>
          ) : (
            <Link to="/owner/calendar" search={{ month }} className={buttonStyles()}>
              See the Stays
            </Link>
          )}
          {m && !released && (
            <p className="text-sm text-muted">
              {firstStatementExpected && m.timing !== 'FUTURE'
                ? `Your first statement arrives in early ${monthOnly(firstStatementExpected)}.`
                : m.timing === 'PAST'
                  ? 'No statement released for this month yet: estimated from its stays and expenses.'
                  : 'Figures change as stays are booked and paid.'}
            </p>
          )}
          {/* The guide waves from the end of this row (clear of the cards above) until the first statement is out. */}
          {firstStatementExpected && (
            <span
              aria-hidden
              className="pointer-events-none ml-auto hidden size-16 place-items-center rounded-full @3xl/content:grid"
              style={{ backgroundColor: GUIDES[guide].tint }}
            >
              <Guide character={guide} size={58} />
            </span>
          )}
        </div>
      </div>
    </section>
  );
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * The month's figures as the admin dashboard's KPI cards: two by two on narrow content, four across from medium up.
 * Each "vs" chip compares with the month before (blank when that month had nothing to compare with). Expenses' chip
 * is neutral: more expenses isn't good news, less isn't bad.
 */
function MonthKpis({ m }: { m: OwnerMonth }) {
  const vs = monthShort(m.change.month);
  const rel = (bps: number | null, tone = true): KpiChange | null =>
    bps === null
      ? null
      : { label: formatChange(bps), direction: !tone || bps === 0 ? 'flat' : bps > 0 ? 'up' : 'down', vs };
  return (
    <div data-tour="owner-figures" className="mt-6 grid grid-cols-2 gap-3 @2xl/content:grid-cols-4 @2xl/content:gap-4">
      <KpiCard
        nested
        label="Gross Revenue"
        value={<KpiMoney cents={m.grossCents} />}
        support={
          <>
            From <strong className="text-ink">{plural(m.stays, 'stay', 'stays')}</strong>
          </>
        }
        change={rel(m.changes.grossBps)}
        chart={<StaysBar stays={m.grossByStay} />}
      />
      <KpiCard
        nested
        label="TruPlan Fee"
        value={<KpiMoney cents={m.managementFeeCents} />}
        support={
          m.feeRatesBps.length === 0
            ? 'No plan in force'
            : m.feeRatesBps.length === 1
              ? `${formatBps(m.feeRatesBps[0]!)} of gross`
              : 'Across your plans'
        }
        change={rel(m.changes.managementFeeBps)}
        chart={<ShareBar shareBps={m.feeShareBps} />}
      />
      <KpiCard
        nested
        label="Expenses"
        value={<KpiMoney cents={m.expensesCents} />}
        support={
          m.expensesShareBps === null ? 'No gross to compare' : `${formatOccupancy(m.expensesShareBps)} of gross`
        }
        change={rel(m.changes.expensesBps, false)}
        chart={<ShareBar shareBps={m.expensesShareBps} tone="rose" />}
      />
      <KpiCard
        nested
        label="Nights Booked"
        value={<KpiOf value={m.nightsBooked} of={m.availableNights} />}
        support={
          m.occupancyBps === null ? (
            'No nights available'
          ) : (
            <>
              <strong className="text-ink">{formatOccupancy(m.occupancyBps)}</strong> occupancy
            </>
          )
        }
        change={
          m.changes.occupancyPoints === null
            ? null
            : {
                label: formatPoints(m.changes.occupancyPoints),
                direction: m.changes.occupancyPoints > 0 ? 'up' : m.changes.occupancyPoints < 0 ? 'down' : 'flat',
                vs,
              }
        }
        chart={<NightsStrip month={m.month} nightsByDay={m.nightsByDay} />}
      />
    </div>
  );
}

/** The net's change on the month before, as a chip beside it: blue and rising, red and falling, or "No Change". */
function NetChange({ cents, vs }: { cents: number; vs: string }) {
  return (
    <Pill
      tone={cents > 0 ? 'sky' : cents < 0 ? 'danger' : 'neutral'}
      icon={cents > 0 ? <ArrowUpRight /> : cents < 0 ? <ArrowDownRight /> : undefined}
      className="figure"
    >
      {changeAmount(cents)}
      <span className="font-normal">vs. {vs}</span>
    </Pill>
  );
}

/**
 * The month at a glance, estimated: net revenue so far from the stays booked, then one mark per night of the month
 * (in the dashboard's Nights Booked colours): nights already stayed, booked nights still to come, then the vacant
 * ones, counted in the key below. Then when the statement will be ready, set apart in a white box edged in blue.
 */
export function ThisMonthCard({ m }: { m: OwnerHome['thisMonth'] }) {
  const { whole, cents } = splitCents(m.estimatedNetCents);
  const free = Math.max(m.daysInMonth - m.nightsBooked, 0);
  // Grouped by kind (not by date): stayed, then to come, then vacant.
  const nights = Array.from({ length: m.daysInMonth }, (_, i) =>
    i < m.nightsStayed ? 'booked' : i < m.nightsStayed + m.nightsUpcoming ? 'upcoming' : 'open',
  );
  const key = [
    { color: NIGHT_COLORS.booked, count: m.nightsStayed, label: 'Nights Booked' },
    { color: NIGHT_COLORS.upcoming, count: m.nightsUpcoming, label: 'Future Bookings' },
    { color: NIGHT_COLORS.open, count: free, label: 'Vacant' },
  ];
  return (
    <Card
      tour="owner-this-month"
      title="Month at a Glance"
      description={monthLabel(m.month)}
      actions={<Pill tone="amber">Estimated</Pill>}
    >
      <p className="text-sm text-muted">Estimated Net Revenue</p>
      <p className="figure text-[2rem] leading-tight font-bold tracking-tight text-ink">
        {whole}
        <span className="text-[0.6em] text-muted">{cents}</span>
      </p>
      <div className="mt-4">
        <div
          role="img"
          aria-label={`${m.nightsStayed} nights stayed and ${m.nightsUpcoming} still to come, of ${m.daysInMonth} in the month`}
          className="flex gap-0.5 @2xl/content:gap-1"
        >
          {nights.map((kind, i) => (
            <span
              key={i}
              data-night={kind}
              className="h-2.5 min-w-0 flex-1 rounded-[3px] transition-[background-color] duration-300"
              style={{ background: NIGHT_COLORS[kind] }}
            />
          ))}
        </div>
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
          {key.map((k) => (
            <li key={k.label} className="inline-flex items-center gap-1.5">
              <span aria-hidden className="h-2.5 w-3.5 rounded-[3px]" style={{ background: k.color }} />
              <strong className="figure text-ink">{k.count}</strong> {k.label}
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-4 rounded-inner border border-primary bg-surface px-3.5 py-2.5 text-sm text-ink">
        Your statement will be ready in early {monthOnly(m.statementExpected)}!
        {m.pendingPayouts > 0 &&
          ` ${m.pendingPayouts === 1 ? 'One payout hasn’t' : `${m.pendingPayouts} payouts haven’t`} arrived yet, so ${m.pendingPayouts === 1 ? 'it isn’t' : 'they aren’t'} counted.`}
      </p>
    </Card>
  );
}

/** Net revenue's colour: the year card's Net Revenue tile is edged in it (green, as gross revenue on the dashboard). */
const NET_COLOR = '#2e9e6a';

/**
 * Net to you by month this year, drawn like the admin dashboard's month bars: released statements as tinted pills in
 * net revenue's green (with the figure above and on hover), this month's estimate fainter with a dashed edge, months
 * still to come a thin grey line. Lettered in bold tracked caps, the latest month with a figure in ink. Given a height
 * (the home page stretches it to the bottom of the rail), the bars grow to fill it.
 */
export function NetByMonthChart({ months, className }: { months: OwnerHome['netByMonth']; className?: string }) {
  const heights = barHeights(months.map((m) => m.netCents));
  if (!months.some((m) => m.state === 'RELEASED')) {
    return (
      <Card title="Net to You by Month" tour="owner-net-by-month" className={className}>
        <EmptyState size="compact" illustration={<RevenueIllustration />} title="No released months yet">
          Each month appears here once its statement is released.
        </EmptyState>
      </Card>
    );
  }
  const latest = months.findLastIndex((m) => m.state !== 'PENDING');
  return (
    <Card
      title="Net to You by Month"
      description="Released Statements & In Progress"
      tour="owner-net-by-month"
      className={cx('flex flex-col', className)}
    >
      {/* Each month stretches to the chart's height (12rem, or more when the card is stretched), so the bars' heights
          (a share of it) resolve. */}
      <ul className="flex min-h-48 flex-1 gap-1.5 @2xl/content:gap-3" aria-label="Net to you by month">
        {months.map((m, i) => {
          const h = heights[i];
          const label =
            m.state === 'PENDING'
              ? `${monthLabel(m.month)}: not released yet`
              : `${monthLabel(m.month)}: ${formatCents(m.netCents!)}${m.state === 'IN_PROGRESS' ? ' so far (estimated)' : ''}`;
          const estimate = m.state === 'IN_PROGRESS';
          return (
            <li key={m.month} className="group/bar flex min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
              <span className="sr-only">{label}</span>
              <span aria-hidden className="figure hidden text-[11px] font-semibold text-muted @3xl/content:block">
                {m.netCents !== null && m.state === 'RELEASED' ? formatCentsCompact(m.netCents) : ''}
              </span>
              {m.state === 'PENDING' || (h === null && !estimate) ? (
                <span aria-hidden className="h-[3px] w-full max-w-10 rounded-full bg-line" />
              ) : (
                <span
                  aria-hidden
                  className="relative w-full max-w-10"
                  style={{ height: h === null ? '6px' : `max(${h}%, 6px)` }}
                >
                  <span
                    className={cx(
                      'relative block h-full w-full overflow-hidden rounded-[6px] border transition-[translate,box-shadow] duration-300 ease-out group-hover/bar:-translate-y-px',
                      estimate && 'border-dashed',
                    )}
                    style={{ ...tintedBarStyle(NET_COLOR), opacity: estimate ? 0.55 : 1 }}
                  >
                    <span className={sheenStyles} />
                  </span>
                  <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1.5 hidden -translate-x-1/2 rounded-control bg-ink px-2 py-1 text-[11px] font-semibold whitespace-nowrap text-white shadow-lg group-hover/bar:block">
                    {label}
                  </span>
                </span>
              )}
              <span
                aria-hidden
                className={cx(
                  'text-[10px] leading-none font-bold tracking-[0.08em] uppercase',
                  i === latest ? 'text-ink' : 'text-muted/80',
                )}
              >
                {monthShort(m.month)}
              </span>
            </li>
          );
        })}
      </ul>
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
        <li className="inline-flex items-center gap-1.5">
          <span
            aria-hidden
            className="relative size-2.5 overflow-hidden rounded-[3px] border"
            style={tintedBarStyle(NET_COLOR)}
          >
            <span className={sheenStyles} />
          </span>
          Released
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span
            aria-hidden
            className="size-2.5 rounded-[3px] border border-dashed"
            style={{ ...tintedBarStyle(NET_COLOR), opacity: 0.55 }}
          />
          In progress
        </li>
      </ul>
    </Card>
  );
}

/** "$2.8k" above a bar (screen text only). */
function formatCentsCompact(cents: number): string {
  return cents >= 100_000 ? `$${(cents / 100_000).toFixed(1)}k` : formatCents(cents).replace(/\.\d\d$/, '');
}

/** The next stays: guest stays by channel, owner stays marked. */
export function ComingUpCard({ items, showProperty }: { items: OwnerHome['comingUp']; showProperty: boolean }) {
  return (
    <Card
      tour="owner-coming-up"
      title="Coming Up"
      actions={
        <Link
          to="/owner/calendar"
          className="inline-flex items-center gap-1 text-sm font-semibold text-primary link-underline"
        >
          Calendar <ArrowRight aria-hidden className="size-4" />
        </Link>
      }
    >
      {items.length === 0 ? (
        <EmptyState size="compact" illustration={<ComingUpIllustration />} title="Nothing booked yet">
          New stays show up here as soon as they’re booked.
        </EmptyState>
      ) : (
        <ul className="flex flex-col">
          {items.map((c) => (
            <li
              key={c.bookingId}
              className="flex items-center gap-3 border-b border-line py-3 first:pt-0 last:border-b-0 last:pb-0"
            >
              <span className="flex w-12 shrink-0 flex-col items-center rounded-inner bg-ground py-1.5 text-center">
                <span className="text-[11px] font-semibold text-muted uppercase">
                  {shortDate(c.checkInDate).split(' ')[0]}
                </span>
                <span className="figure text-lg leading-none font-bold text-ink">
                  {shortDate(c.checkInDate).split(' ')[1]}
                </span>
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium text-ink">
                  {c.kind === 'OWNER_STAY' ? 'Your stay' : `${channelLabel(c.channel ?? 'OTHER')} guest`}
                </p>
                <p className="flex items-center gap-1 text-xs text-muted">
                  <Moon aria-hidden className="size-3" />
                  {c.nights} night{c.nights === 1 ? '' : 's'} · to {shortDate(c.checkOutDate)}
                  {showProperty ? ` · ${c.property.name}` : ''}
                </p>
              </div>
              {c.kind === 'OWNER_STAY' && <Pill tone="lavender">Owner Stay</Pill>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
