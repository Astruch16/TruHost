import { useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { unwrap } from '@truhost/api-client';
import { CircleAlert, CircleCheck, Clock3, FilePlus2 } from 'lucide-react';
import { useApi } from '../../lib/api-context';
import type { StatementMonth, StatementRow } from '../../lib/api-types';

import { cx } from '../../lib/cx';
import { formatCents } from '../../lib/money';
import { monthLabel, shortDate } from '../../lib/months';
import { clampPage, pageCount, pageSlice } from '../../lib/paging';
import { useAdminPropertyLooks } from '../../lib/property-looks';
import { queries } from '../../lib/queries';
import { usePrefetchStatement } from '../../lib/statement-query';
import {
  STATE_BAR,
  STATE_BORDER,
  STATE_LABEL,
  STATE_ORDER,
  STATE_TONE,
  STATEMENTS_PAGE_SIZE,
} from '../../lib/statements';
import { buttonStyles, updatingStyles } from '../../lib/styles';
import type { ToyIconName } from '../../lib/toy-icons';
import { KpiCard, KpiMoney } from '../dashboard/kpi-card';
import { ErrorAlert, LoadError } from '../ui/alert';
import { AnimatedHeight } from '../ui/animated-height';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { Confirmation } from '../ui/confirmation';
import { EmptyState } from '../ui/empty-state';
import { MonthStepper } from '../ui/month-stepper';
import { PageHeader } from '../ui/page-header';
import { Pager } from '../ui/pager';
import { Pill } from '../ui/pill';
import { PillTabs } from '../ui/pill-tabs';
import { PropertyPhoto } from '../ui/property-photo';
import { Skeleton } from '../ui/skeleton';
import { Table } from '../ui/table';
import { ToyIcon } from '../ui/toy-icon';

/** What the list is narrowed to: every property, or those whose statement is in one state. */
type Filter = 'ALL' | StatementRow['state'];

/**
 * The admin Statements page: every property's owner statement for a month, with its state and net, totals for the
 * month, and "Generate drafts for all properties". Opening a row goes to the statement. The list can be narrowed to
 * one state, and more than a page of properties (STATEMENTS_PAGE_SIZE) is stepped through below it.
 */

export function StatementsPage({ month, onMonthChange }: { month: string; onMonthChange: (month: string) => void }) {
  const api = useApi();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const data = useQuery(queries.statementMonth(api, month));
  // Only for the properties' pictures and colours.
  const properties = useQuery(queries.properties(api));
  const [done, setDone] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('ALL');
  const [page, setPage] = useState(1);

  const generate = useMutation({
    mutationFn: () => unwrap(api.POST('/v1/statements/generate', { body: { month } })),
    onSuccess: (result) => {
      qc.setQueryData(queries.statementMonth(api, month).queryKey, result);
      void qc.invalidateQueries({ queryKey: ['statements'] });
      setDone(
        result.created > 0
          ? `Started ${result.created} draft${result.created === 1 ? '' : 's'} for ${monthLabel(month)}.`
          : result.totals.counts.NOT_STARTED > 0
            ? `No drafts started: ${monthLabel(month)} hasn’t started, or a later month is already finalized.`
            : 'Every property already has a statement for this month.',
      );
    },
  });
  const start = useMutation({
    mutationFn: (propertyId: string) =>
      unwrap(api.POST('/v1/properties/{id}/statements', { params: { path: { id: propertyId } }, body: { month } })),
    onSuccess: async (statement) => {
      await qc.invalidateQueries({ queryKey: ['statements'] });
      void navigate({
        to: '/admin/statements/$statementId',
        params: { statementId: statement.id },
        viewTransition: true,
      });
    },
  });

  const m = data.data;
  const counts = m?.totals.counts;
  const total = m?.items.length ?? 0;
  const changeMonth = (next: string) => {
    setDone(null);
    generate.reset();
    setPage(1);
    onMonthChange(next);
  };

  const propertyList = properties.data?.items ?? [];
  const propertyLooks = useAdminPropertyLooks(propertyList);
  const looks = new Map(
    propertyList.map((p) => [
      p.id,
      { url: p.coverPhoto?.thumbUrl ?? null, scene: propertyLooks.rank(p.id), color: propertyLooks.colors.get(p.id) },
    ]),
  );
  // Narrowing and paging what the API returned; the month's totals above always cover every property.
  const filters: { key: Filter; label: string; count?: number }[] = [
    { key: 'ALL', label: 'All', count: total },
    ...STATE_ORDER.map((s) => ({ key: s, label: STATE_LABEL[s], count: counts?.[s] })),
  ];
  const matching = (m?.items ?? []).filter((r) => filter === 'ALL' || r.state === filter);
  const pages = pageCount(matching.length, STATEMENTS_PAGE_SIZE);
  const current = clampPage(page, matching.length, STATEMENTS_PAGE_SIZE);
  const shown = pageSlice(matching, current, STATEMENTS_PAGE_SIZE);
  const firstShown = (current - 1) * STATEMENTS_PAGE_SIZE + 1;

  return (
    <>
      <PageHeader
        title="Statements"
        description="Each property’s monthly owner statement: review the draft, finalize it, then release the payout."
        actions={
          <Button
            onClick={() => generate.mutate()}
            loading={generate.isPending}
            disabled={!counts || counts.NOT_STARTED === 0}
          >
            <FilePlus2 aria-hidden className="size-4" /> Generate Drafts for All Properties
          </Button>
        }
      />
      {data.error ? (
        <LoadError what="statements" onRetry={() => void data.refetch()} retrying={data.isFetching} />
      ) : !m ? (
        <div role="status" aria-label="Loading statements" className="flex flex-col gap-6">
          <div className="grid grid-cols-2 gap-3 @2xl/content:grid-cols-4 @2xl/content:gap-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-28 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-72 rounded-card" />
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-2 gap-3 @2xl/content:grid-cols-4 @2xl/content:gap-4">
            <KpiCard
              label="Net to Owners"
              value={<KpiMoney cents={m.totals.netCents} />}
              support={`${total} propert${total === 1 ? 'y' : 'ies'}, ${monthLabel(m.month)}`}
            />
            <KpiCard
              label="To Release"
              value={<KpiMoney cents={m.totals.toReleaseCents} />}
              support={
                counts!.FINALIZED === 1 ? '1 finalized, not paid yet' : `${counts!.FINALIZED} finalized, not paid yet`
              }
            />
            <KpiCard
              label="Released"
              value={<KpiMoney cents={m.totals.releasedCents} />}
              support={`${counts!.RELEASED} of ${total} paid out`}
            />
            <KpiCard
              label="Still to Finalize"
              value={counts!.DRAFT + counts!.NOT_STARTED}
              support={
                counts!.NOT_STARTED > 0 ? `${counts!.NOT_STARTED} not started yet` : 'Every property has a draft'
              }
            />
          </div>
          {/* The month's progress sits beside the list only where the list's columns still fit; else it goes below. */}
          <div className="grid grid-cols-1 items-start gap-6 @[84rem]/content:grid-cols-[minmax(0,1fr)_22rem]">
            <Card
              title="By Property"
              description={`${monthLabel(m.month)} · ${total} propert${total === 1 ? 'y' : 'ies'}`}
              actions={<MonthStepper month={month} onChange={changeMonth} />}
            >
              <div className="mb-4 flex flex-col gap-2 empty:hidden">
                {done && <Confirmation>{done}</Confirmation>}
                <ErrorAlert error={generate.error ?? start.error} />
              </div>
              {total === 0 ? (
                <EmptyState title="No properties yet">
                  Statements belong to properties. Add one under Properties, then come back here.
                </EmptyState>
              ) : (
                <div className="flex flex-col gap-4">
                  {/* The sliding switch the dashboard, Expenses, Damage, Bookings and Time Off use. */}
                  <PillTabs
                    label="Show"
                    options={filters}
                    value={filter}
                    onChange={(next) => {
                      setFilter(next);
                      setPage(1);
                    }}
                    className="self-start"
                  />
                  {/* The card's height glides when the filter or the page changes how many rows there are. */}
                  <AnimatedHeight>
                    {matching.length === 0 ? (
                      <p key={filter} className="animate-fade-in px-1 py-8 text-center text-sm text-muted">
                        No statements are {STATE_LABEL[filter as StatementRow['state']].toLowerCase()} for{' '}
                        {monthLabel(m.month)}.
                      </p>
                    ) : (
                      // Each figure has its own labelled column, with fixed widths for all but the name. Where the card is
                      // too narrow for the columns (under 52rem), each row stacks instead: the name, then the status and
                      // what's to do, then the net and the action, then nights and gross. Roles are spelled out because a
                      // row laid out as a grid can lose its table semantics. (Not the shared Th/Td: their padding and
                      // display would fight the stacked layout.)
                      <div className="@container/list">
                        <Table
                          role="table"
                          aria-label={`Statements for ${monthLabel(m.month)}`}
                          aria-busy={data.isPlaceholderData || undefined}
                          className={cx(
                            'block table-fixed @[52rem]/list:table',
                            updatingStyles(data.isPlaceholderData),
                          )}
                        >
                          <thead
                            role="rowgroup"
                            className="hidden text-xs font-semibold text-muted @[52rem]/list:table-header-group"
                          >
                            <tr role="row">
                              <th
                                role="columnheader"
                                scope="col"
                                className="border-b border-line px-3 py-2.5 font-semibold whitespace-nowrap"
                              >
                                Property
                              </th>
                              <th
                                role="columnheader"
                                scope="col"
                                className="w-[7.75rem] border-b border-line px-3 py-2.5 text-center font-semibold whitespace-nowrap"
                              >
                                Status
                              </th>
                              <th
                                role="columnheader"
                                scope="col"
                                className="w-[10.75rem] border-b border-line px-3 py-2.5 font-semibold whitespace-nowrap"
                              >
                                To do
                              </th>
                              <th
                                role="columnheader"
                                scope="col"
                                className="hidden w-[14rem] border-b border-line px-3 py-2.5 font-semibold whitespace-nowrap @[72rem]/list:table-cell"
                              >
                                Progress
                              </th>
                              <th
                                role="columnheader"
                                scope="col"
                                className="w-[4rem] text-right border-b border-line px-3 py-2.5 font-semibold whitespace-nowrap"
                              >
                                Nights
                              </th>
                              <th
                                role="columnheader"
                                scope="col"
                                className="w-[6.5rem] text-right border-b border-line px-3 py-2.5 font-semibold whitespace-nowrap"
                              >
                                Gross
                              </th>
                              <th
                                role="columnheader"
                                scope="col"
                                className="w-[7.25rem] text-right border-b border-line px-3 py-2.5 font-semibold whitespace-nowrap"
                              >
                                Net to owner
                              </th>
                              <th
                                role="columnheader"
                                scope="col"
                                className="w-[7.5rem] border-b border-line px-3 py-2.5 font-semibold whitespace-nowrap"
                              >
                                <span className="sr-only">Action</span>
                              </th>
                            </tr>
                          </thead>
                          <tbody
                            role="rowgroup"
                            className={cx(
                              'block px-3 @[52rem]/list:table-row-group @[52rem]/list:px-0',
                              '[&>tr+tr]:border-t [&>tr+tr]:border-line-soft',
                              '@[52rem]/list:[&>tr+tr>td]:border-t @[52rem]/list:[&>tr+tr>td]:border-line-soft',
                            )}
                          >
                            {shown.map((row) => (
                              <StatementListRow
                                key={row.property.id}
                                row={row}
                                look={looks.get(row.property.id)}
                                starting={start.isPending && start.variables === row.property.id}
                                onStart={() => start.mutate(row.property.id)}
                              />
                            ))}
                          </tbody>
                        </Table>
                      </div>
                    )}
                  </AnimatedHeight>
                  {pages > 1 && (
                    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                      <p aria-live="polite" className="figure text-sm text-muted">
                        Showing{' '}
                        <strong className="font-semibold text-ink">
                          {shown.length > 1 ? `${firstShown}–${firstShown + shown.length - 1}` : firstShown}
                        </strong>{' '}
                        of <strong className="font-semibold text-ink">{matching.length}</strong>
                      </p>
                      <Pager label="Statement pages" page={current} pageCount={pages} onChange={setPage} />
                    </div>
                  )}
                </div>
              )}
            </Card>
            <MonthProgress month={m} />
          </div>
        </div>
      )}
    </>
  );
}

/** A cell: a block in a stacked row, a padded table cell where the columns fit. */
const CELL = 'block p-0 @[52rem]/list:table-cell @[52rem]/list:px-3 @[52rem]/list:py-3 @[52rem]/list:align-middle';
/** A stacked row's lines sit under the name, past the picture. */
const INDENT = 'pl-[3.25rem]';
/** Shown only in a stacked row, where the column headings are hidden. */
const STACKED_ONLY = '@[52rem]/list:hidden';

/**
 * One property's statement for the month, a column each: the property's picture and name, the state, what's left
 * to do, the three steps (draft, finalized, released), nights, gross, the net, and the action. Stacked (a narrow
 * card), the figures carry their own labels.
 */
function StatementListRow({
  row,
  look,
  starting,
  onStart,
}: {
  row: StatementRow;
  /** The property's picture and colour, as in the Bookings list. */
  look: { url: string | null; scene: number; color: string | undefined } | undefined;
  starting: boolean;
  onStart: () => void;
}) {
  // Only used when there is a statement to open.
  const prefetch = usePrefetchStatement(row.statementId ?? '');
  return (
    <tr
      role="row"
      className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-4 first:pt-1 last:pb-1 @[52rem]/list:table-row"
    >
      <td role="cell" className={cx(CELL, 'col-span-3')}>
        <span className="flex min-w-0 items-center gap-3">
          {/* The margin leaves room for the picture's ring. */}
          <PropertyPhoto className="ml-[3px]" url={look?.url} scene={look?.scene ?? 0} color={look?.color} />
          <span className="flex min-w-0 flex-col">
            {row.statementId ? (
              <Link
                to="/admin/statements/$statementId"
                params={{ statementId: row.statementId }}
                viewTransition
                {...prefetch}
                className="truncate text-[15px] font-semibold text-ink link-underline"
              >
                {row.property.name}
              </Link>
            ) : (
              <span className="truncate text-[15px] font-semibold text-ink">{row.property.name}</span>
            )}
            {row.property.archived && <span className="text-xs text-muted">Archived</span>}
          </span>
        </span>
      </td>
      {/* Centred under its heading where there are columns; stacked, it starts the line under the name. */}
      <td role="cell" className={cx(CELL, INDENT, 'row-start-2 @[52rem]/list:text-center')}>
        <Pill tone={STATE_TONE[row.state]}>{STATE_LABEL[row.state]}</Pill>
      </td>
      <td role="cell" className={cx(CELL, 'col-span-2 row-start-2')}>
        <RowNote row={row} />
      </td>
      <td role="cell" className="hidden px-3 py-3 align-middle @[72rem]/list:table-cell">
        <StatementSteps state={row.state} className="grid" />
      </td>
      {/* Stacked, nights and gross share the last line, under the net; the Gross column's own cell is hidden. */}
      <td
        role="cell"
        className={cx(
          CELL,
          INDENT,
          'figure col-span-3 row-start-4 text-xs text-muted @[52rem]/list:text-right @[52rem]/list:text-sm',
        )}
      >
        {row.nightsBooked}
        <span className={STACKED_ONLY}>
          {' '}
          night{row.nightsBooked === 1 ? '' : 's'} · {formatCents(row.grossCents)} gross
        </span>
      </td>
      <td role="cell" className="figure hidden px-3 py-3 text-right align-middle text-muted @[52rem]/list:table-cell">
        {formatCents(row.grossCents)}
      </td>
      <td
        role="cell"
        className={cx(
          CELL,
          INDENT,
          'figure col-span-2 row-start-3 text-[15px] font-semibold @[52rem]/list:text-right',
          row.netCents < 0 ? 'text-danger-deep' : 'text-ink',
        )}
      >
        <span className={cx(STACKED_ONLY, 'mr-1.5 text-sm font-normal text-muted')}>Net to owner</span>
        {formatCents(row.netCents)}
      </td>
      <td role="cell" className={cx(CELL, 'col-start-3 row-start-3 @[52rem]/list:text-right')}>
        <RowAction row={row} starting={starting} onStart={onStart} />
      </td>
    </tr>
  );
}

const STEPS = [
  { state: 'DRAFT', label: 'Draft' },
  { state: 'FINALIZED', label: 'Finalized' },
  { state: 'RELEASED', label: 'Released' },
] as const;

/** Draft, finalized, released: a filled step for each the statement has reached, joined by a line. */
function StatementSteps({ state, className }: { state: StatementRow['state']; className?: string }) {
  const reached = STATE_ORDER.indexOf(state) - 1;
  return (
    <ol aria-label="Steps" className={cx('w-48 grid-cols-3 gap-x-1', className)}>
      {STEPS.map((s, i) => {
        const done = i <= reached;
        return (
          <li key={s.state} className="text-center first:text-left last:text-right">
            <span aria-hidden className={cx('block h-1.5 rounded-full', done ? STATE_BAR[state] : 'bg-line')} />
            <span className={cx('mt-1.5 block text-[11px]', i === reached ? 'font-semibold text-ink' : 'text-muted')}>
              {s.label}
              <span className="sr-only">{done ? ': done' : ': not yet'}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Where the month's statements are: a bar split by state, the count in each, and what's left to do. Counts and sums
 * of what the API returned; nothing is computed here.
 */
function MonthProgress({ month: m }: { month: StatementMonth }) {
  const total = m.items.length;
  const counts = m.totals.counts;
  const blockers = m.items.reduce((n, r) => n + r.blockers, 0);
  const pending = m.items.reduce((n, r) => n + r.pendingPayouts, 0);
  const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  // Each step's picture is one of the 3D icons already in the set (lib/toy-icons.ts).
  const next: { key: string; icon: ToyIconName; text: string }[] = [];
  if (counts.NOT_STARTED > 0) {
    // A statement page.
    next.push({
      key: 'start',
      icon: 'notices/monthly-statement',
      text: `Start ${plural(counts.NOT_STARTED, 'draft')}`,
    });
  }
  if (blockers > 0) {
    // A wrench and a screwdriver.
    next.push({
      key: 'fix',
      icon: 'expense-categories/repairs-maintenance',
      text: `Fix ${plural(blockers, 'issue')} before finalizing`,
    });
  }
  if (pending > 0) {
    // An hourglass: still waiting on them.
    next.push({
      key: 'payouts',
      icon: 'empty-states/nothing-coming-up',
      text: `${plural(pending, 'payout')} not entered yet`,
    });
  }
  if (counts.DRAFT > 0) {
    // A stamped certificate.
    next.push({
      key: 'review',
      icon: 'expense-categories/licensing-permits',
      text: `Review and finalize ${plural(counts.DRAFT, 'draft')}`,
    });
  }
  if (counts.FINALIZED > 0) {
    // Coins beside a wallet.
    next.push({ key: 'release', icon: 'details/cleaner-pay', text: `Release ${plural(counts.FINALIZED, 'payout')}` });
  }

  return (
    <Card title="Month Progress" description={`Where ${monthLabel(m.month)}’s statements are.`}>
      {total === 0 ? (
        <p className="text-sm text-muted">Nothing to track until there’s a property.</p>
      ) : (
        // Below the list (narrower screens) the card is wide, so the counts go on one row.
        <div className="@container/progress">
          <div
            role="img"
            aria-label={STATE_ORDER.map((s) => `${counts[s]} ${STATE_LABEL[s].toLowerCase()}`).join(', ')}
            className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-ground"
          >
            {STATE_ORDER.filter((s) => counts[s] > 0).map((s) => (
              <span key={s} className={STATE_BAR[s]} style={{ flexGrow: counts[s] }} />
            ))}
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-2 @xl/progress:grid-cols-4">
            {STATE_ORDER.map((s) => (
              // White, outlined in the colour of its dot.
              <div key={s} className={cx('rounded-inner border-[1.5px] bg-surface px-3 py-2.5', STATE_BORDER[s])}>
                <dt className="flex items-center gap-1.5 text-xs text-muted">
                  <span aria-hidden className={cx('size-2 rounded-full', STATE_BAR[s])} />
                  {STATE_LABEL[s]}
                </dt>
                <dd className="figure mt-0.5 text-xl font-semibold text-ink">{counts[s]}</dd>
              </div>
            ))}
          </dl>
          <h3 className="mt-6 mb-4 text-sm font-semibold text-ink">Up Next</h3>
          {next.length === 0 ? (
            <p className="toy-hover-target flex items-center gap-3 text-sm text-ink">
              <ToyIcon name="empty-states/all-clear" size={36} tile={false} className="shrink-0" />
              Every statement is paid out.
            </p>
          ) : (
            <ul className="flex flex-col gap-3.5 text-sm text-ink">
              {next.map((n) => (
                <li key={n.key} className="toy-hover-target flex items-center gap-3">
                  <ToyIcon name={n.icon} size={36} tile={false} className="shrink-0" />
                  {n.text}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-5 border-t border-line-soft pt-4 text-xs leading-relaxed text-muted">
            Drafts and months not started show live figures; finalized and released statements show what was issued.
          </p>
        </div>
      )}
    </Card>
  );
}

function RowNote({ row }: { row: StatementRow }) {
  if (row.state === 'RELEASED' && row.releasedOn) {
    return (
      <span className="inline-flex items-center gap-1 text-sm whitespace-nowrap text-sky-deep">
        <CircleCheck aria-hidden className="size-3.5" />
        Paid {shortDate(row.releasedOn)}
      </span>
    );
  }
  if (row.state === 'FINALIZED') return <span className="text-sm whitespace-nowrap text-muted">Ready to release</span>;
  const notes = [];
  if (row.blockers > 0) {
    notes.push(
      <span key="b" className="inline-flex items-center gap-1 text-danger-deep">
        <CircleAlert aria-hidden className="size-3.5" />
        {row.blockers} to fix
      </span>,
    );
  }
  if (row.pendingPayouts > 0) {
    notes.push(
      <span key="p" className="inline-flex items-center gap-1 text-amber-deep">
        <Clock3 aria-hidden className="size-3.5" />
        {row.pendingPayouts} payout{row.pendingPayouts === 1 ? '' : 's'} pending
      </span>,
    );
  }
  if (notes.length === 0) {
    return (
      <span className="text-sm whitespace-nowrap text-muted">
        {row.state === 'DRAFT' ? 'Ready to finalize' : 'No draft yet'}
      </span>
    );
  }
  return <span className="flex flex-col items-start gap-0.5 text-sm font-medium whitespace-nowrap">{notes}</span>;
}

function RowAction({ row, starting, onStart }: { row: StatementRow; starting: boolean; onStart: () => void }) {
  if (!row.statementId) {
    return (
      <Button variant="secondary" size="sm" loading={starting} onClick={onStart}>
        Start Draft
      </Button>
    );
  }
  return <OpenStatement row={row} statementId={row.statementId} />;
}

/** Review, Release or View: cross-fades to the statement, which starts loading as the pointer or focus arrives. */
function OpenStatement({ row, statementId }: { row: StatementRow; statementId: string }) {
  const prefetch = usePrefetchStatement(statementId);
  const label = row.state === 'DRAFT' ? 'Review' : row.state === 'FINALIZED' ? 'Release' : 'View';
  return (
    <Link
      to="/admin/statements/$statementId"
      params={{ statementId }}
      viewTransition
      {...prefetch}
      // What needs doing (review, release) stands out; a paid-out statement is only there to look at.
      className={buttonStyles({ variant: row.state === 'RELEASED' ? 'quiet' : 'primary', size: 'sm' })}
      aria-label={`${label}: ${row.property.name}`}
    >
      {label}
    </Link>
  );
}
