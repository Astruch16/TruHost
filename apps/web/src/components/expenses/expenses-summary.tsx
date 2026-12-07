import type { Expense } from '../../lib/api-types';
import { expenseIcon } from '../../lib/expenses';
import { categoryLabel } from '../../lib/format';
import { KpiCard, KpiMoney, KpiOf } from '../dashboard/kpi-card';
import { ProgressBar } from '../dashboard/kpi-charts';
import { ToyIcon } from '../ui/toy-icon';

/**
 * The month's expenses at a glance, above the list: what comes off owners' statements (from the API's reporting, the
 * dashboard read; never added up here), how many receipts are in, and how many expenses there are, by who pays and by
 * category. Voided expenses don't count.
 */
export function ExpensesSummary({
  ownerExpensesCents,
  items,
}: {
  ownerExpensesCents: number;
  items: readonly Expense[];
}) {
  const active = items.filter((e) => e.voidedAt === null);
  const withReceipt = active.filter((e) => e.receipts.length > 0).length;
  const missing = active.filter((e) => e.missingReceipt).length;
  const owner = active.filter((e) => e.bearer === 'OWNER').length;
  const categories = [...new Set(active.map((e) => e.category))];
  return (
    <div className="grid gap-3 @2xl/content:grid-cols-3 @2xl/content:gap-4">
      <KpiCard
        label="Owner Expenses"
        value={<KpiMoney cents={ownerExpensesCents} />}
        support="Deducted on owners’ statements"
      />
      <KpiCard
        label="Receipts In"
        value={<KpiOf value={withReceipt} of={active.length} />}
        support={
          missing > 0 ? (
            <>
              <strong className="text-ink">{missing}</strong> missing a receipt
            </>
          ) : active.length > 0 ? (
            'All in'
          ) : (
            'No expenses yet'
          )
        }
        chart={<ProgressBar done={withReceipt} of={active.length} />}
      />
      <KpiCard
        label="Expenses"
        value={active.length}
        support={
          active.length === 0 ? (
            'None this month'
          ) : (
            <>
              <strong className="text-ink">{owner}</strong> owner-borne ·{' '}
              <strong className="text-ink">{active.length - owner}</strong> TruHost cost
            </>
          )
        }
        chart={
          categories.length > 0 && (
            <ul aria-label="Categories" className="flex flex-wrap gap-1.5">
              {categories.map((c) => (
                <li key={c} title={categoryLabel(c)} className="toy-hover-target">
                  <ToyIcon name={expenseIcon(c)} size={18} label={categoryLabel(c)} />
                </li>
              ))}
            </ul>
          )
        }
      />
    </div>
  );
}
