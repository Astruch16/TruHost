import type { Dashboard } from '../../lib/api-types';
import { KpiCard, KpiMoney, KpiOf } from '../dashboard/kpi-card';
import { NightlyRange, ProgressBar, StaysBar } from '../dashboard/kpi-charts';

/**
 * The month's money at a glance, above the bookings list: owner gross, how many payouts are in, cleaning fees and
 * average nightly earnings. Every figure comes from the API's reporting (the dashboard read); none is worked out here.
 */
export function BookingsSummary({ data }: { data: Dashboard }) {
  const k = data.kpis;
  const entered = k.stays - k.incompleteBookings;
  return (
    <div className="grid grid-cols-2 gap-3 @2xl/content:grid-cols-4 @2xl/content:gap-4">
      <KpiCard
        label="Owner Gross"
        value={<KpiMoney cents={k.grossCents} />}
        support={
          <>
            From <strong className="text-ink">{k.stays}</strong> stay{k.stays === 1 ? '' : 's'}
          </>
        }
        chart={<StaysBar stays={k.grossByStay} />}
      />
      <KpiCard
        label="Payouts Entered"
        value={<KpiOf value={entered} of={k.stays} />}
        support={
          k.incompleteBookings > 0 ? (
            <>
              <strong className="text-ink">{k.incompleteBookings}</strong> waiting on payout
            </>
          ) : k.stays > 0 ? (
            'All in'
          ) : (
            'No stays yet'
          )
        }
        chart={<ProgressBar done={entered} of={k.stays} />}
      />
      <KpiCard
        label="Cleaning Fees"
        value={<KpiMoney cents={data.breakdown.cleaningFeesCents} />}
        support="Kept by TruHost, not owner gross"
      />
      <KpiCard
        label="Avg. Nightly Earnings"
        value={k.avgNightlyEarningsCents === null ? '—' : <KpiMoney cents={k.avgNightlyEarningsCents} />}
        support={
          <>
            Across <strong className="text-ink">{k.completeNights}</strong> night{k.completeNights === 1 ? '' : 's'}
          </>
        }
        chart={<NightlyRange lowCents={k.nightlyLowCents} highCents={k.nightlyHighCents} />}
      />
    </div>
  );
}
