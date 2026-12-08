import { useState } from 'react';
import { FileText, Pencil, X, XCircle } from 'lucide-react';
import type { Expense } from '../../lib/api-types';
import {
  EXPENSE_FILTER_LABELS,
  EXPENSE_FILTERS,
  expenseFilterCounts,
  expenseIcon,
  matchesExpenseFilter,
  type ExpenseFilter,
} from '../../lib/expenses';
import { cx } from '../../lib/cx';
import { categoryLabel } from '../../lib/format';
import { formatCents } from '../../lib/money';
import { monthLabel, shortDate } from '../../lib/months';
import { updatingStyles } from '../../lib/styles';
import { DateBadge } from '../bookings/booking-parts';
import { ReceiptUploadButton } from '../receipt-upload-button';
import { Button } from '../ui/button';
import { AnimatedHeight } from '../ui/animated-height';
import { PillTabs } from '../ui/pill-tabs';
import { Pill } from '../ui/pill';
import { Table, TableState, TBody, Td, Th, THead, Tr } from '../ui/table';
import { ToyIcon } from '../ui/toy-icon';

/**
 * The month's expenses: quick filters with counts, then each one with its date, its category's 3D icon, what it was and
 * where from, who pays, the amount, and its receipts (view, add, or "Missing receipt"). Laid out like the bookings list.
 */
export function ExpensesList({
  month,
  items,
  loading,
  error,
  updating,
  propertyName,
  onEdit,
  onVoid,
  onView,
  onRemoveReceipt,
  onError,
}: {
  month: string;
  items: Expense[];
  loading: boolean;
  error: unknown;
  /** The list is still the previous month's while this one loads: shown dimmed. */
  updating: boolean;
  /** Shows a Property column (several properties in view). */
  propertyName?: (propertyId: string) => string;
  onEdit: (expense: Expense) => void;
  onVoid: (expense: Expense) => void;
  onView: (fileId: string) => void;
  onRemoveReceipt: (expense: Expense, receipt: Expense['receipts'][number]) => void;
  onError: (error: unknown) => void;
}) {
  const [filter, setFilter] = useState<ExpenseFilter>('ALL');
  const counts = expenseFilterCounts(items);
  const shown = items.filter((e) => matchesExpenseFilter(e, filter));
  const options = EXPENSE_FILTERS.filter((f) => f === 'ALL' || f === filter || counts[f] > 0).map((f) => ({
    key: f,
    label: EXPENSE_FILTER_LABELS[f],
    count: counts[f],
  }));
  const columns = propertyName ? 7 : 6;
  return (
    <div className="flex flex-col gap-4">
      {!loading && !error && (
        <PillTabs label="Show" options={options} value={filter} onChange={setFilter} className="self-start" />
      )}
      {/* Like the dashboard's switches: the pill slides, new rows fade in and the list's height glides. */}
      <AnimatedHeight>
        {/*
          Fixed layout, so the columns never depend on which rows are showing: switching filters can't move them. The
          short columns have set widths, Property and Receipt a share of the table, and Expense the rest. Below the
          minimum width the table scrolls sideways rather than squeezing Expense.
        */}
        <Table
          aria-busy={updating || undefined}
          className={cx(updatingStyles(updating), 'table-fixed', propertyName ? 'min-w-[58rem]' : 'min-w-[48rem]')}
        >
          <THead>
            <tr>
              <Th className="w-[4.5rem]">Date</Th>
              <Th>Expense</Th>
              {propertyName && <Th className="w-[15%]">Property</Th>}
              <Th className="w-[6.5rem]">Paid by</Th>
              <Th align="right" className="w-[6.5rem]">
                Amount
              </Th>
              <Th className={propertyName ? 'w-1/4' : 'w-[28%]'}>Receipt</Th>
              <Th align="right" className="w-[6.5rem]">
                <span className="sr-only">Actions</span>
              </Th>
            </tr>
          </THead>
          <TBody>
            <TableState
              columns={columns}
              loading={loading}
              error={error}
              empty={!loading && !error && shown.length === 0}
              emptyMessage={`No expenses under “${EXPENSE_FILTER_LABELS[filter]}” in ${monthLabel(month)}.`}
            />
            {shown.map((e) => {
              const voided = e.voidedAt !== null;
              return (
                <Tr
                  key={e.id}
                  interactive
                  // Rows already showing stay put through a switch; only rows that newly appear fade in (no movement).
                  className={cx('animate-fade-in', voided && 'text-muted')}
                >
                  <Td className="whitespace-nowrap">
                    <DateBadge date={e.incurredOn} />
                    <span className="sr-only">{shortDate(e.incurredOn)}</span>
                  </Td>
                  <Td>
                    <span className="toy-hover-target flex items-center gap-3">
                      <ToyIcon
                        name={expenseIcon(e.category)}
                        size={26}
                        className={voided ? 'shrink-0 opacity-50' : 'shrink-0'}
                      />
                      <span className="min-w-0 break-words">
                        <span className={voided ? 'block font-medium line-through' : 'block font-medium text-ink'}>
                          {e.description}
                        </span>
                        <span className="block text-xs text-muted">
                          {[categoryLabel(e.category), e.vendor].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                    </span>
                  </Td>
                  {propertyName && <Td className="font-semibold break-words text-ink">{propertyName(e.propertyId)}</Td>}
                  <Td>
                    {e.bearer === 'TRUHOST' ? <Pill tone="lavender">TruHost</Pill> : <Pill tone="sky">Owner</Pill>}
                  </Td>
                  <Td align="right" className={voided ? 'figure line-through' : 'figure font-semibold text-ink'}>
                    {formatCents(e.amountCents)}
                  </Td>
                  <Td>
                    {voided ? (
                      <span className="flex flex-col items-start gap-0.5">
                        <Pill tone="neutral">Voided</Pill>
                        {e.voidReason && <span className="block max-w-full truncate text-xs">{e.voidReason}</span>}
                      </span>
                    ) : (
                      <span className="flex flex-wrap items-center gap-1.5">
                        {e.receipts.map((r) => (
                          // One pill, two controls: the name opens the receipt, the × removes it.
                          <span
                            key={r.id}
                            className="inline-flex max-w-44 items-center rounded-full bg-surface text-xs font-medium text-ink shadow-[0_1px_1px_rgb(16_20_18/0.04)] ring-1 ring-line ring-inset"
                          >
                            <button
                              type="button"
                              onClick={() => onView(r.fileId)}
                              className="inline-flex min-w-0 items-center gap-1.5 rounded-l-full py-[3px] pr-1.5 pl-2 transition-colors hover:bg-ground"
                            >
                              <FileText aria-hidden className="size-3.5 shrink-0 text-primary" />
                              <span className="sr-only">View receipt </span>
                              <span className="truncate">{r.filename ?? 'Receipt'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveReceipt(e, r)}
                              aria-label={`Remove receipt ${r.filename ?? ''} from ${e.description}`.replace('  ', ' ')}
                              title="Remove receipt"
                              className="inline-flex shrink-0 items-center rounded-r-full py-[5px] pr-2 pl-1 text-muted transition-colors hover:bg-ground hover:text-danger-deep"
                            >
                              <X aria-hidden className="size-3.5" />
                            </button>
                          </span>
                        ))}
                        {e.missingReceipt && <Pill tone="rose">Missing receipt</Pill>}
                        <ReceiptUploadButton
                          propertyId={e.propertyId}
                          expenseId={e.id}
                          receiptDate={e.incurredOn}
                          onError={onError}
                          compact={e.receipts.length > 0}
                          className={e.receipts.length > 0 ? undefined : 'text-primary'}
                        />
                      </span>
                    )}
                  </Td>
                  <Td align="right">
                    {!voided && (
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="quiet"
                          size="sm"
                          onClick={() => onEdit(e)}
                          aria-label={`Edit ${e.description}`}
                          title="Edit"
                        >
                          <Pencil aria-hidden className="size-4" />
                        </Button>
                        <Button
                          variant="quiet"
                          size="sm"
                          onClick={() => onVoid(e)}
                          aria-label={`Void ${e.description}`}
                          title="Void expense"
                        >
                          <XCircle aria-hidden className="size-4" />
                        </Button>
                      </div>
                    )}
                  </Td>
                </Tr>
              );
            })}
          </TBody>
        </Table>
      </AnimatedHeight>
    </div>
  );
}
