import { createFileRoute, notFound } from '@tanstack/react-router';
import { ExpensesList } from '../../components/expenses/expenses-list';
import { ExpensesSummary } from '../../components/expenses/expenses-summary';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import { PageHeader } from '../../components/ui/page-header';
import type { Expense } from '../../lib/api-types';

/**
 * Dev only: the Expenses page's layout on fixture expenses (no sign-in, no API), for review screenshots. `?all=1` shows
 * two properties. The real page is /admin/expenses.
 */
export const Route = createFileRoute('/dev/expenses')({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  validateSearch: (search: Record<string, unknown>) => ({
    all: Boolean(search.all) && !['false', '0'].includes(String(search.all)),
  }),
  component: ExpensesPreview,
});

const NAMES: Record<string, string> = { p1: 'Petersburg Retreat', p2: 'Cedar Cabin' };

const receipt = (id: string, filename: string | null) => ({
  id,
  fileId: `f-${id}`,
  receiptDate: '2026-10-01',
  description: null,
  filename,
  contentType: 'application/pdf',
});

const expense = (id: string, propertyId: string, extra: Partial<Expense>): Expense => ({
  id,
  propertyId,
  category: 'SUPPLIES',
  bearer: 'OWNER',
  incurredOn: '2026-10-04',
  vendor: null,
  description: 'Expense',
  amountCents: 0,
  gstCents: null,
  pstCents: null,
  receipts: [],
  missingReceipt: false,
  voidedAt: null,
  voidReason: null,
  ...extra,
});

const EXPENSES: Expense[] = [
  expense('a', 'p1', {
    incurredOn: '2026-10-03',
    description: 'Toilet paper, soap and dish tabs',
    vendor: 'Costco',
    amountCents: 8_742,
    receipts: [receipt('r1', 'costco-oct-3.pdf')],
  }),
  expense('b', 'p2', {
    category: 'REPAIRS_MAINTENANCE',
    incurredOn: '2026-10-07',
    description: 'Fix leaking kitchen tap',
    vendor: 'Island Plumbing',
    amountCents: 18_500,
    missingReceipt: true,
  }),
  expense('c', 'p1', {
    category: 'INTERNET',
    incurredOn: '2026-10-10',
    description: 'Monthly internet',
    vendor: 'Telus',
    amountCents: 9_500,
    receipts: [receipt('r2', 'telus-october.pdf')],
  }),
  expense('d', 'p1', {
    category: 'SUBSCRIPTIONS',
    bearer: 'TRUHOST',
    incurredOn: '2026-10-12',
    description: 'Smart lock subscription',
    vendor: 'Igloohome',
    amountCents: 1_999,
  }),
  expense('e', 'p2', {
    category: 'FURNISHINGS',
    incurredOn: '2026-10-18',
    description: 'Replacement duvet and covers',
    vendor: 'IKEA',
    amountCents: 24_997,
    receipts: [receipt('r3', null), receipt('r4', 'ikea-return.pdf')],
  }),
  expense('f', 'p1', {
    category: 'CLEANING',
    incurredOn: '2026-10-21',
    description: 'Deep clean after long stay',
    amountCents: 12_000,
    missingReceipt: true,
  }),
  expense('g', 'p1', {
    category: 'UTILITIES',
    incurredOn: '2026-10-22',
    description: 'BC Hydro',
    vendor: 'BC Hydro',
    amountCents: 6_412,
    voidedAt: '2026-10-23T18:00:00.000Z',
    voidReason: 'Entered twice',
  }),
];

function ExpensesPreview() {
  const { all } = Route.useSearch();
  const items = all ? EXPENSES : EXPENSES.filter((e) => e.propertyId === 'p1');
  // Fixture figure standing in for the dashboard read's owner expenses.
  const ownerExpensesCents = all ? 59_639 : 30_242;
  return (
    <div className="@container/content min-h-dvh bg-ground px-4 py-6 @2xl/content:px-8 @2xl/content:py-8">
      <div className="mx-auto max-w-[1680px]">
        <PageHeader
          title="Expenses"
          description="Purchases for each property, dated by receipt. Owner-borne ones are deducted on statements."
          actions={<Button>Add expense</Button>}
        />
        <div className="flex flex-col gap-6">
          <ExpensesSummary ownerExpensesCents={ownerExpensesCents} items={items} />
          <Card>
            <ExpensesList
              month="2026-10"
              items={items}
              loading={false}
              error={null}
              updating={false}
              propertyName={all ? (id) => NAMES[id] ?? '' : undefined}
              onEdit={() => undefined}
              onVoid={() => undefined}
              onView={() => undefined}
              onRemoveReceipt={() => undefined}
              onError={() => undefined}
            />
          </Card>
        </div>
      </div>
    </div>
  );
}
