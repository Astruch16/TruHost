import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { unwrap } from '@truhost/api-client';
import { ReceiptText } from 'lucide-react';
import { ExpenseDialog } from '../../../components/expense-dialog';
import { ExpensesList } from '../../../components/expenses/expenses-list';
import { RemoveReceiptDialog } from '../../../components/expenses/remove-receipt-dialog';
import { ExpensesSummary } from '../../../components/expenses/expenses-summary';
import { ErrorAlert } from '../../../components/ui/alert';
import { Button } from '../../../components/ui/button';
import { Card } from '../../../components/ui/card';
import { Dialog } from '../../../components/ui/dialog';
import { EmptyState } from '../../../components/ui/empty-state';
import { Field } from '../../../components/ui/field';
import { Input } from '../../../components/ui/input';
import { MonthStepper } from '../../../components/ui/month-stepper';
import { PageHeader } from '../../../components/ui/page-header';
import { SkeletonKpi } from '../../../components/ui/skeleton';
import { useApi } from '../../../lib/api-context';
import type { Expense } from '../../../lib/api-types';
import { formatCents } from '../../../lib/money';
import { monthKey, monthLabel, monthRange } from '../../../lib/months';
import { queries } from '../../../lib/queries';
import { usePrefetchAdjacentMonths } from '../../../lib/month-prefetch';
import { updatingStyles } from '../../../lib/styles';
import { monthSearch, useScope } from '../../../lib/scope';
import { openFile } from '../../../lib/upload';
import { Lingering } from '../../../components/ui/lingering';

/**
 * Expenses for the month, for the property chosen in the switcher or all: the month at a glance (owner expenses from
 * the API's reporting, receipts in, how many and of what), quick filters, and each expense with its category's 3D
 * icon, who pays, the amount and its receipts. Laid out like Bookings.
 */
export const Route = createFileRoute('/_app/admin/expenses')({
  validateSearch: monthSearch,
  component: Expenses,
});

function Expenses() {
  const api = useApi();
  const navigate = Route.useNavigate();
  const month = Route.useSearch().month ?? monthKey();
  const setMonth = (m: string) => void navigate({ search: { month: m }, resetScroll: false });
  const { propertyId: scopedId } = useScope();
  const propertyId = scopedId ?? '';
  const [editing, setEditing] = useState<Expense | 'new' | null>(null);
  const [voiding, setVoiding] = useState<Expense | null>(null);
  const [removing, setRemoving] = useState<{ expense: Expense; receipt: Expense['receipts'][number] } | null>(null);
  const [actionError, setActionError] = useState<unknown>(null);
  const properties = useQuery(queries.properties(api));
  const expenses = useQuery(queries.expenses(api, monthRange(month), propertyId || undefined));
  // Owner expenses come from the API's reporting (the dashboard read), never added up here.
  const summary = useQuery(queries.dashboard(api, month, propertyId || null));
  usePrefetchAdjacentMonths(
    month,
    (m) => queries.expenses(api, monthRange(m), propertyId || undefined),
    expenses.isSuccess,
  );
  usePrefetchAdjacentMonths(month, (m) => queries.dashboard(api, m, propertyId || null), summary.isSuccess);
  const propertyList = properties.data?.items ?? [];
  const nameOf = (id: string) => propertyList.find((p) => p.id === id)?.name ?? '';
  const items = expenses.data?.items ?? [];
  const noProperties = properties.isSuccess && propertyList.length === 0;
  const showProperty = !propertyId && propertyList.length > 1;
  const view = (fileId: string) => void openFile(api, fileId).catch(setActionError);
  const updating = expenses.isPlaceholderData || summary.isPlaceholderData;

  return (
    <>
      <PageHeader
        title="Expenses"
        description="Purchases for each property, dated by receipt. Owner-borne ones are deducted on statements."
        actions={
          <>
            <MonthStepper month={month} onChange={setMonth} />
            <Button onClick={() => setEditing('new')} disabled={noProperties}>
              <ReceiptText aria-hidden className="size-4" /> Add Expense
            </Button>
          </>
        }
      />
      <div className="flex flex-col gap-6">
        {!noProperties &&
          (summary.data && expenses.data ? (
            <div aria-busy={updating || undefined} className={updatingStyles(updating)}>
              <ExpensesSummary ownerExpensesCents={summary.data.breakdown.ownerExpensesCents} items={items} />
            </div>
          ) : summary.error || expenses.error ? null : (
            <div className="grid gap-3 @2xl/content:grid-cols-3 @2xl/content:gap-4">
              {[0, 1, 2].map((i) => (
                <SkeletonKpi key={i} chart className="min-h-36" />
              ))}
            </div>
          ))}
        <ErrorAlert error={actionError} />
        <Card>
          {noProperties ? (
            <EmptyState title="Add a property first">
              Expenses belong to a property. Create one under Properties, then come back here.
            </EmptyState>
          ) : expenses.isSuccess && !expenses.isPlaceholderData && items.length === 0 ? (
            <EmptyState
              title={`No expenses in ${monthLabel(month)}`}
              action={<Button onClick={() => setEditing('new')}>Add Expense</Button>}
            >
              Record each purchase with its receipt. Supply restocks are owner-borne.
            </EmptyState>
          ) : (
            <ExpensesList
              month={month}
              items={items}
              loading={expenses.isPending}
              error={expenses.error}
              updating={expenses.isPlaceholderData}
              propertyName={showProperty ? nameOf : undefined}
              onEdit={setEditing}
              onVoid={setVoiding}
              onView={view}
              onRemoveReceipt={(expense, receipt) => setRemoving({ expense, receipt })}
              onError={setActionError}
            />
          )}
        </Card>
      </div>
      {editing && (
        <ExpenseDialog
          key={editing === 'new' ? 'new' : editing.id}
          onClose={() => setEditing(null)}
          properties={propertyList}
          initialPropertyId={propertyId || undefined}
          expense={editing === 'new' ? undefined : editing}
        />
      )}
      <Lingering value={voiding}>
        {(expense, open) => <VoidDialog expense={expense} open={open} onClose={() => setVoiding(null)} />}
      </Lingering>
      {removing && (
        <RemoveReceiptDialog
          key={removing.receipt.id}
          expense={removing.expense}
          receipt={removing.receipt}
          onClose={() => setRemoving(null)}
        />
      )}
    </>
  );
}

function VoidDialog({ expense, open, onClose }: { expense: Expense; open: boolean; onClose: () => void }) {
  const api = useApi();
  const qc = useQueryClient();
  const [reason, setReason] = useState('');
  const voidIt = useMutation({
    mutationFn: () =>
      unwrap(api.POST('/v1/expenses/{id}/void', { params: { path: { id: expense.id } }, body: { reason } })),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['expenses'] });
      onClose();
    },
  });
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && !voidIt.isPending && onClose()}
      title="Void This Expense?"
      description={`${expense.description}, ${formatCents(expense.amountCents)}. It stays on record, marked void, and is no longer deducted.`}
      size="sm"
      footer={
        <>
          <Button variant="secondary" disabled={voidIt.isPending} onClick={onClose}>
            Keep Expense
          </Button>
          <Button
            variant="danger-solid"
            loading={voidIt.isPending}
            disabled={!reason.trim()}
            onClick={() => voidIt.mutate()}
          >
            Void Expense
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <Field label="Reason" hint="Required, e.g. “Entered twice”." required>
          <Input value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
        </Field>
        <ErrorAlert error={voidIt.error} />
      </div>
    </Dialog>
  );
}
