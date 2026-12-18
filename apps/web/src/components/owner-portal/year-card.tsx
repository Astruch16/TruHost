import type { ReactNode } from 'react';
import type { OwnerHome } from '@truhost/shared';
import { cx } from '../../lib/cx';
import { formatOccupancy } from '../../lib/format';
import { KpiMoney } from '../dashboard/kpi-card';
import { Pill } from '../ui/pill';

/**
 * The year so far, from the owner's released statements: net revenue (what they were paid), nights booked, occupancy
 * and average nightly earnings, each on a white tile edged in its own colour (so the four read as four kinds of
 * figure) under its own header, beneath a card header that says how much of the year it covers.
 */
export function YearToDateCard({ ytd, month }: { ytd: OwnerHome['yearToDate']; month: string }) {
  const monthsSoFar = Number(month.slice(5, 7));
  return (
    <section
      aria-labelledby="ytd"
      data-tour="owner-ytd"
      className="rounded-card bg-surface shadow-card p-5 @2xl/content:p-6"
    >
      <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-[0.12em] text-muted uppercase">Year to date</p>
          <h2
            id="ytd"
            className="mt-1 font-display text-[1.5rem] leading-tight font-semibold tracking-[-0.01em] text-ink"
          >
            {ytd.year} at a Glance
          </h2>
          <p className="mt-0.5 text-sm text-muted">
            {ytd.months === 0
              ? 'These fill in as your monthly statements are released.'
              : `From your released statement${ytd.months === 1 ? '' : 's'}. Every figure is final.`}
          </p>
        </div>
        <Pill tone="sky">
          {ytd.months} of {monthsSoFar} month{monthsSoFar === 1 ? '' : 's'} released
        </Pill>
      </header>
      <dl className="grid grid-cols-2 gap-3 @3xl/content:grid-cols-4">
        <YearStat
          label="Net Revenue"
          edge="border-[#2e9e6a]"
          value={<KpiMoney cents={ytd.netCents} />}
          support="Paid Out This Year"
        />
        <YearStat label="Nights Booked" edge="border-sky-mid" value={ytd.nightsBooked} support="By Guests" />
        <YearStat
          label="Occupancy"
          edge="border-lavender-mid"
          value={formatOccupancy(ytd.occupancyBps)}
          support="Nights Have Been Booked"
        />
        <YearStat
          label="Avg. Nightly Earnings"
          edge="border-amber-mid"
          value={ytd.avgNightlyEarningsCents === null ? '—' : <KpiMoney cents={ytd.avgNightlyEarningsCents} />}
          support="After Fees"
        />
      </dl>
    </section>
  );
}

/**
 * One figure: a small header ruled off from the figure below it, then a short note, on a white tile edged in the
 * figure's colour (`edge`, a literal border class: green money in, blue nights, lavender occupancy, gold nightly).
 */
function YearStat({ label, value, support, edge }: { label: string; value: ReactNode; support: string; edge: string }) {
  return (
    <div
      className={cx(
        '@container/stat flex min-w-0 flex-col rounded-inner border bg-surface px-4 shadow-card-inner pt-3.5 pb-4',
        edge,
      )}
    >
      {/* Room for two lines, label at the bottom: the rule and the figure line up across tiles even when a label
          (e.g. "Avg. nightly earnings") wraps. */}
      <dt className="flex min-h-[calc(2lh+0.5rem+1px)] items-end border-b border-line pb-2 text-xs font-semibold tracking-[0.08em] text-muted uppercase">
        {label}
      </dt>
      <dd className="figure mt-3 text-[1.625rem] leading-tight font-bold tracking-[-0.03em] whitespace-nowrap text-ink @[11rem]/stat:text-[1.875rem]">
        {value}
      </dd>
      <dd className="mt-1 text-xs text-muted">{support}</dd>
    </div>
  );
}
