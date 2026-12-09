import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { MonthFigures } from '@truhost/shared';
import { OWN_PROPERTY_PLAN_ID } from '@truhost/shared';
import { useApi } from '../../lib/api-context';
import type { ToyIconName } from '../../lib/toy-icons';
import { cx } from '../../lib/cx';
import { formatBps, formatOccupancy } from '../../lib/format';
import { formatCents } from '../../lib/money';
import { monthLabel } from '../../lib/months';
import { usePrefetchAdjacentMonths } from '../../lib/month-prefetch';
import { queries } from '../../lib/queries';
import { updatingStyles } from '../../lib/styles';
import { LoadError } from '../ui/alert';
import { Card } from '../ui/card';
import { MonthStepper } from '../ui/month-stepper';
import { Skeleton } from '../ui/skeleton';
import { Pill } from '../ui/pill';
import { ToyIcon } from '../ui/toy-icon';

/**
 * The owner's month: what they earned (net) up front, then gross, nights and occupancy, and average nightly earnings,
 * and where the gross went (fee, expenses, net) as a bar. All figures come from the API's reporting module. The
 * month stepper here drives the whole page.
 */
export function MonthOverview({
  propertyId,
  month,
  onMonthChange,
}: {
  propertyId: string;
  month: string;
  onMonthChange: (month: string) => void;
}) {
  const api = useApi();
  const summary = useQuery(queries.propertySummary(api, propertyId, month));
  usePrefetchAdjacentMonths(month, (m) => queries.propertySummary(api, propertyId, m), summary.isSuccess);
  const f = summary.data;

  return (
    <Card
      title="Your Month"
      description={monthLabel(month)}
      actions={<MonthStepper month={month} onChange={onMonthChange} />}
    >
      {summary.error ? (
        <LoadError what="this month’s figures" onRetry={() => void summary.refetch()} retrying={summary.isFetching} />
      ) : !f ? (
        <div className="flex flex-col gap-4">
          <Skeleton className="h-28 rounded-inner" />
          <Skeleton className="h-24 rounded-inner" />
        </div>
      ) : (
        <div
          // A month's figures fade in when they arrive (not while the previous month shows dimmed).
          key={f.month}
          aria-busy={summary.isPlaceholderData || undefined}
          className={cx('flex animate-fade-in flex-col gap-6', updatingStyles(summary.isPlaceholderData))}
        >
          <Figures f={f} />
          {/* Always the same shape, empty months included, so stepping between months doesn't jump. */}
          <Breakdown f={f} />
          {f.incompleteBookings > 0 && (
            <p className="text-sm text-muted">
              {f.incompleteBookings} stay{f.incompleteBookings === 1 ? ' is' : 's are'} waiting on a payout and not
              counted yet.
            </p>
          )}
        </div>
      )}
    </Card>
  );
}

function Figures({ f }: { f: MonthFigures }) {
  return (
    <div className="grid gap-3 @xl/content:grid-cols-[1.3fr_1fr_1fr]">
      {/* The headline tile: white with a blue border, set apart from the grey-bordered tiles beside it. */}
      <div className="flex flex-col justify-between gap-3 rounded-inner border border-primary bg-surface p-5 text-sky-deep @xl/content:row-span-2">
        <p className="text-sm font-semibold">Net to you</p>
        <p className="figure text-4xl font-bold tracking-tight">{formatCents(f.netCents)}</p>
        <p className="text-sm text-sky-deep/80">
          {f.managementFeeCents > 0 ? 'After the management fee and expenses.' : 'After expenses.'}
        </p>
      </div>
      <Tile
        label="Gross Revenue"
        value={formatCents(f.grossCents)}
        note={`${f.stays} stay${f.stays === 1 ? '' : 's'}`}
      />
      <Tile
        label="Nights Booked"
        value={`${f.nightsBooked} of ${f.availableNights}`}
        note={
          <span className="flex items-center gap-2">
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-line-soft">
              <span
                className="block h-full rounded-full bg-sky-mid"
                style={{ width: `${Math.min(100, (f.occupancyBps ?? 0) / 100)}%` }}
              />
            </span>
            {formatOccupancy(f.occupancyBps)}
          </span>
        }
      />
      <Tile
        className="@xl/content:col-start-2 @xl/content:col-end-4"
        label="Avg. Nightly Earnings"
        value={f.avgNightlyEarningsCents === null ? '—' : formatCents(f.avgNightlyEarningsCents)}
        note="Your gross per booked night"
      />
    </div>
  );
}

function Tile({
  label,
  value,
  note,
  className,
}: {
  label: string;
  value: string;
  note: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx('flex flex-col gap-1 rounded-inner border border-line-soft p-4', className)}>
      <p className="text-sm font-bold text-ink">{label}</p>
      <p className="figure text-2xl font-bold tracking-tight text-ink">{value}</p>
      <div className="text-xs text-muted">{note}</div>
    </div>
  );
}

/**
 * Where the gross went, read top to bottom like a statement: gross revenue, then each deduction (with what it is and
 * its share of gross), then what the owner keeps. A bar above shows the same split, and each line's dot matches its
 * piece of the bar. Zero deductions say so in words ("None", "No fee") instead of "−$0.00".
 */
function Breakdown({ f }: { f: MonthFigures }) {
  const ownProperty = f.plan?.id === OWN_PROPERTY_PLAN_ID;
  const total = Math.max(f.grossCents, f.managementFeeCents + f.ownerExpensesCents + Math.max(f.netCents, 0), 1);
  // Shares of gross, for reading only (the amounts themselves come from the API).
  const share = (cents: number) => (f.grossCents > 0 ? Math.round((cents / f.grossCents) * 100) : null);
  const keep = share(Math.max(f.netCents, 0));
  const segments = [
    { key: 'net', cents: Math.max(f.netCents, 0), className: SEGMENT.net },
    { key: 'fee', cents: f.managementFeeCents, className: SEGMENT.fee },
    { key: 'expenses', cents: f.ownerExpensesCents, className: SEGMENT.expenses },
  ].filter((s) => s.cents > 0);
  const feeNote = ownProperty
    ? 'Own property · no fee'
    : f.managementFeeBps === null
      ? 'No plan in force'
      : `${f.plan?.name ?? 'Plan'} · ${formatBps(f.managementFeeBps)} of gross`;

  return (
    <section
      aria-labelledby="where-it-went"
      className="flex flex-col gap-4 rounded-inner border border-line-soft bg-surface p-4 @2xl/content:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="where-it-went" className="font-semibold text-ink">
          Where It Went
        </h3>
        {keep !== null && (
          <Pill tone="sky" className="figure">
            You keep {keep}%
          </Pill>
        )}
      </div>
      <div aria-hidden className="flex h-3 gap-1 overflow-hidden rounded-full bg-line-soft">
        {segments.map((s) => (
          <span
            key={s.key}
            className={cx('h-full first:rounded-l-full last:rounded-r-full', s.className)}
            style={{ width: `${(s.cents / total) * 100}%` }}
          />
        ))}
      </div>
      <dl className="flex flex-col">
        <Line
          icon="empty-states/revenue"
          label="Gross revenue"
          note={f.stays === 0 ? 'No stays this month' : `${f.stays} stay${f.stays === 1 ? '' : 's'} this month`}
          value={formatCents(f.grossCents)}
        />
        <Line
          icon={ownProperty ? 'rooms/entry' : 'details/cleaner-pay'}
          dot={SEGMENT.fee}
          label="Management fee"
          note={feeNote}
          value={f.managementFeeCents > 0 ? `−${formatCents(f.managementFeeCents)}` : null}
          empty={ownProperty || f.managementFeeBps === 0 ? 'No fee' : 'None'}
          share={f.managementFeeCents > 0 ? share(f.managementFeeCents) : null}
        />
        <Line
          icon="empty-states/no-receipts"
          dot={SEGMENT.expenses}
          label="Expenses"
          note={f.ownerExpensesCents > 0 ? 'Paid from your earnings' : 'None this month'}
          value={f.ownerExpensesCents > 0 ? `−${formatCents(f.ownerExpensesCents)}` : null}
          empty="None"
          share={f.ownerExpensesCents > 0 ? share(f.ownerExpensesCents) : null}
        />
      </dl>
      {/* What's left, set apart like the Net to you tile above: white with a blue border. */}
      <div className="flex items-center justify-between gap-4 rounded-inner border border-primary bg-surface px-4 py-3.5">
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-semibold text-sky-deep">
            <span aria-hidden className={cx('size-2.5 shrink-0 rounded-full', SEGMENT.net)} />
            Net to you
          </p>
          <p className="text-xs text-muted">Gross, less the fee and expenses</p>
        </div>
        <p
          className={cx(
            'figure text-2xl font-bold tracking-tight',
            f.netCents < 0 ? 'text-danger-deep' : 'text-sky-deep',
          )}
        >
          {formatCents(f.netCents)}
        </p>
      </div>
    </section>
  );
}

/** The bar's colours, shared with each line's dot so the two read together. */
const SEGMENT = { net: 'bg-primary', fee: 'bg-lavender-deep', expenses: 'bg-rose-mid' } as const;

/**
 * One line of the breakdown: its 3D icon on a small tile, what it is (with its bar colour and a short note), and the
 * amount with its share of gross beneath, or a word ("None", "No fee") when there's nothing. Render inside a <dl>.
 */
function Line({
  icon,
  dot,
  label,
  note,
  value,
  empty = '—',
  share = null,
}: {
  icon: ToyIconName;
  /** The colour of this line's piece of the bar; none for gross, which is the whole bar. */
  dot?: string;
  label: string;
  note: string;
  value: string | null;
  empty?: string;
  /** Share of gross, in whole percent, for reading only. */
  share?: number | null;
}) {
  return (
    <div className="toy-hover-target flex items-center gap-3 border-b border-line-soft py-3 first:pt-1 last:border-b-0 last:pb-1">
      <ToyIcon name={icon} size={26} className="shrink-0" />
      <div className="min-w-0 flex-1">
        <dt className="font-medium text-pretty text-ink">
          {/* Inline, so a label that wraps on a phone keeps its dot beside the first word. */}
          {dot && (
            <span aria-hidden className={cx('mr-2 mb-px inline-block size-2.5 rounded-full align-middle', dot)} />
          )}
          {label}
        </dt>
        <p className="text-xs text-pretty text-muted">{note}</p>
      </div>
      <dd className="flex shrink-0 flex-col items-end gap-0.5 text-right">
        {value === null ? (
          <span className="rounded-full bg-ground px-2.5 py-0.5 text-sm font-medium text-muted">{empty}</span>
        ) : (
          <span className="figure font-semibold text-ink">{value}</span>
        )}
        {share !== null && <span className="figure text-xs text-muted">{share}% of gross</span>}
      </dd>
    </div>
  );
}
