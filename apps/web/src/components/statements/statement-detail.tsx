import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { unwrap } from '@truhost/api-client';
import { ArrowLeft, ArrowRight, Check, Download, Eye, Lock, Send, ShieldCheck, Trash2 } from 'lucide-react';
import { useApi } from '../../lib/api-context';
import { usePrefetchBookingsMonth } from '../../lib/bookings-prefetch';
import type { Statement } from '../../lib/api-types';
import { cx } from '../../lib/cx';
import { addMonths, monthLabel } from '../../lib/months';
import { queries } from '../../lib/queries';
import { STATE_LABEL, STATE_TONE, shortDay, stayDates } from '../../lib/statements';
import { buttonStyles } from '../../lib/styles';
import type { ToyIconName } from '../../lib/toy-icons';
import { openFile } from '../../lib/upload';
import { ChannelPill } from '../bookings/booking-parts';
import { ErrorAlert, LoadError } from '../ui/alert';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { Confirmation } from '../ui/confirmation';
import { PageHeader } from '../ui/page-header';
import { Pill } from '../ui/pill';
import { Skeleton } from '../ui/skeleton';
import { SuccessNotice } from '../ui/success-notice';
import { ToyIcon } from '../ui/toy-icon';
import {
  AdjustmentDialog,
  FinalizeDialog,
  PdfPreviewDialog,
  ReleaseDialog,
  VoidAdjustmentDialog,
} from './statement-dialogs';
import { DeleteStatementDialog } from './delete-statement-dialog';
import { AdjustmentsSection, ExpensesSection, OwnerStaysSection, StaysSection } from './statement-sections';
import { StatementSummary } from './statement-summary';
import { Lingering } from '../ui/lingering';

type Open = 'finalize' | 'release' | 'adjust' | 'preview' | 'delete' | { void: string } | null;

/**
 * One owner statement (admin): its totals beside the stays, owner stays, expenses and adjustments, what blocks it,
 * and the actions for where it stands (finalize or delete a draft, release a finalized one, open a released one's
 * PDF).
 * `correcting` is a finalized statement whose correction the admin came here to add (opens the adjustment form).
 */
export function StatementDetail({ statementId, correcting }: { statementId: string; correcting?: string }) {
  const api = useApi();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const query = useQuery(queries.statement(api, statementId));
  const [open, setOpen] = useState<Open>(correcting ? 'adjust' : null);
  const [milestone, setMilestone] = useState<'finalized' | 'released' | null>(null);
  const [actionError, setActionError] = useState<unknown>(null);

  const correctNextMonth = useMutation({
    mutationFn: (s: Statement) =>
      unwrap(
        api.POST('/v1/properties/{id}/statements', {
          params: { path: { id: s.property.id } },
          body: { month: addMonths(s.month, 1) },
        }),
      ),
    onSuccess: async (next, s) => {
      await qc.invalidateQueries({ queryKey: ['statements'] });
      void navigate({
        to: '/admin/statements/$statementId',
        params: { statementId: next.id },
        search: { correcting: s.id },
      });
    },
    onError: setActionError,
  });

  if (query.error) {
    return <LoadError what="this statement" onRetry={() => void query.refetch()} retrying={query.isFetching} />;
  }
  const s = query.data;
  if (!s) {
    return (
      <div role="status" aria-label="Loading statement" className="flex flex-col gap-6">
        <Skeleton className="h-16 w-2/3 rounded-inner" />
        <div className="grid gap-6 @5xl/content:grid-cols-[minmax(0,1fr)_24rem]">
          <Skeleton className="h-96 rounded-card" />
          <Skeleton className="h-96 rounded-card" />
        </div>
      </div>
    );
  }

  /** A mutation returned the statement as it now stands: show it, and refresh the month's list. */
  const done = (next: Statement, what?: 'finalized' | 'released') => {
    qc.setQueryData(queries.statement(api, statementId).queryKey, next);
    void qc.invalidateQueries({ queryKey: ['statements', 'month'] });
    setOpen(null);
    if (what) setMilestone(what);
  };
  const month = monthLabel(s.month);
  const voiding = typeof open === 'object' && open !== null ? s.adjustments.find((a) => a.id === open.void) : undefined;

  return (
    <>
      <Link
        to="/admin/statements"
        search={{ month: s.month }}
        viewTransition
        className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink"
      >
        <ArrowLeft aria-hidden className="size-4" /> All statements for {month}
      </Link>
      <PageHeader
        eyebrow={`Owner statement · ${month}`}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {s.property.name}
            <Pill tone={STATE_TONE[s.status]}>{STATE_LABEL[s.status]}</Pill>
          </span>
        }
        description={
          s.owners.length === 0
            ? 'No owner on this property yet.'
            : `${s.owners.length > 1 ? 'Owners' : 'Owner'}: ${s.owners.map((o) => `${o.firstName} ${o.lastName}`).join(', ')}`
        }
        actions={
          <>
            {s.can.preview && (
              <Button variant="secondary" onClick={() => setOpen('preview')}>
                <Eye aria-hidden className="size-4" /> Preview PDF
              </Button>
            )}
            {s.status === 'DRAFT' && (
              <Button variant="danger" onClick={() => setOpen('delete')}>
                <Trash2 aria-hidden className="size-4" /> Delete Draft
              </Button>
            )}
            {s.status === 'DRAFT' && (
              <Button onClick={() => setOpen('finalize')} disabled={!s.can.finalize}>
                <Lock aria-hidden className="size-4" /> Finalize
              </Button>
            )}
            {s.status === 'FINALIZED' && (
              <Button onClick={() => setOpen('release')} disabled={!s.can.release}>
                <Send aria-hidden className="size-4" /> Release Payout
              </Button>
            )}
            {s.pdf && (
              <Button onClick={() => void openFile(api, s.pdf!.fileId).catch(setActionError)}>
                <Download aria-hidden className="size-4" /> Statement PDF
              </Button>
            )}
          </>
        }
      />

      <div className="flex flex-col gap-6">
        {milestone === 'finalized' && (
          <SuccessNotice title={`${month} is finalized for ${s.property.name}`}>
            Its bookings and expenses are locked. Release the payout once you’ve sent it.
          </SuccessNotice>
        )}
        {milestone === 'released' && (
          <Confirmation>Released. The PDF is stored and the statement is final.</Confirmation>
        )}
        <ErrorAlert error={actionError} />
        {s.status === 'DRAFT' && <DraftNotes statement={s} />}

        <div className="grid items-start gap-6 @5xl/content:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="flex min-w-0 flex-col gap-6">
            <StaysSection statement={s} />
            <OwnerStaysSection statement={s} />
            <ExpensesSection statement={s} />
            <AdjustmentsSection
              statement={s}
              onAdd={() => setOpen('adjust')}
              onVoid={(id) => setOpen({ void: id })}
              onCorrectNextMonth={() => correctNextMonth.mutate(s)}
              correcting={correctNextMonth.isPending}
            />
          </div>
          <div className="order-first flex flex-col gap-6 @5xl/content:sticky @5xl/content:top-6 @5xl/content:order-none">
            <Card title="Summary">
              <StatementSummary statement={s} />
            </Card>
            <Card title="Progress">
              <Progress statement={s} />
            </Card>
          </div>
        </div>
      </div>

      {/* Each stays mounted a moment after closing, so it fades out with its backdrop. */}
      <Lingering value={open === 'finalize'}>
        {(_, shown) => (
          <FinalizeDialog
            statement={s}
            open={shown}
            onOpenChange={() => setOpen(null)}
            onDone={(n) => done(n, 'finalized')}
          />
        )}
      </Lingering>
      <Lingering value={open === 'release'}>
        {(_, shown) => (
          <ReleaseDialog
            statement={s}
            open={shown}
            onOpenChange={() => setOpen(null)}
            onDone={(n) => done(n, 'released')}
          />
        )}
      </Lingering>
      <Lingering value={open === 'adjust' && s.status === 'DRAFT'}>
        {(_, shown) => (
          <AdjustmentDialog
            statement={s}
            open={shown}
            onOpenChange={() => setOpen(null)}
            onDone={(n) => done(n)}
            initialCorrects={correcting && s.correctable.some((c) => c.id === correcting) ? correcting : ''}
          />
        )}
      </Lingering>
      <Lingering value={voiding}>
        {(adjustment, shown) => (
          <VoidAdjustmentDialog
            adjustment={adjustment}
            open={shown}
            onOpenChange={() => setOpen(null)}
            onDone={(n) => done(n)}
          />
        )}
      </Lingering>
      <Lingering value={open === 'preview'}>
        {(_, shown) => <PdfPreviewDialog statement={s} open={shown} onOpenChange={() => setOpen(null)} />}
      </Lingering>
      <Lingering value={open === 'delete' && s.status === 'DRAFT'}>
        {(_, shown) => (
          <DeleteStatementDialog
            statement={s}
            open={shown}
            onOpenChange={() => setOpen(null)}
            onDeleted={() =>
              // Back to the month's list, where the property now shows as not started; then forget the deleted draft.
              void navigate({ to: '/admin/statements', search: { month: s.month }, replace: true }).then(() =>
                qc.removeQueries({ queryKey: queries.statement(api, statementId).queryKey }),
              )
            }
          />
        )}
      </Lingering>
    </>
  );
}

/** What stands between a draft and finalizing it, and the stays still waiting on a payout. */
function DraftNotes({ statement: s }: { statement: Statement }) {
  if (s.blockers.length === 0 && s.pendingPayouts.length === 0) {
    return (
      <Notice
        tone="sky"
        icon="expense-categories/licensing-permits"
        title="Ready to finalize"
        note="Figures follow the month’s records until you do."
      />
    );
  }
  const n = s.pendingPayouts.length;
  return (
    <div className="grid gap-4 @3xl/content:grid-cols-2">
      {s.blockers.length > 0 && (
        <Notice
          alert
          tone="danger"
          icon="expense-categories/repairs-maintenance"
          title="Before this can be finalized"
          note={s.blockers.length === 1 ? 'One thing to fix first.' : `${s.blockers.length} things to fix first.`}
        >
          <ul className="flex flex-col gap-2">
            {s.blockers.map((b) => (
              <li
                key={b.code}
                className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-control bg-danger-tint/45 px-3 py-2.5 text-sm text-ink"
              >
                <span className="min-w-0">{b.message}</span>
                <BlockerAction blocker={b} statement={s} />
              </li>
            ))}
          </ul>
        </Notice>
      )}
      {n > 0 && (
        <Notice
          tone="amber"
          icon="empty-states/nothing-coming-up"
          title={`${n === 1 ? 'A stay is' : `${n} stays are`} waiting on a payout`}
          note="Finalizing now counts them at $0 (you’ll be asked to confirm)."
        >
          <ul className="flex flex-col gap-2">
            {s.pendingPayouts.map((p) => (
              <li
                key={p.bookingId}
                className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 rounded-control bg-amber-tint/55 px-3 py-2 text-sm"
              >
                <span className="font-medium whitespace-nowrap text-ink">
                  {stayDates(p.checkInDate, p.checkOutDate)}
                </span>
                <ChannelPill booking={{ kind: 'GUEST', channel: p.channel }} />
                {p.guestName && <span className="text-xs text-muted">{p.guestName}</span>}
              </li>
            ))}
          </ul>
          <EnterPayouts month={s.month} />
        </Notice>
      )}
    </div>
  );
}

const NOTICE_TONE = {
  danger: { border: 'border-danger-light', title: 'text-danger-deep' },
  amber: { border: 'border-amber-mid', title: 'text-amber-deep' },
  sky: { border: 'border-sky-mid', title: 'text-sky-deep' },
} as const;

/** A notice on white, outlined in its tone: a 3D icon beside its title and line, then what it lists. */
function Notice({
  tone,
  icon,
  title,
  note,
  alert = false,
  children,
}: {
  tone: keyof typeof NOTICE_TONE;
  icon: ToyIconName;
  title: string;
  note: string;
  alert?: boolean;
  children?: ReactNode;
}) {
  return (
    <div
      role={alert ? 'alert' : undefined}
      className={cx('flex flex-col rounded-inner border-[1.5px] bg-surface p-4', NOTICE_TONE[tone].border)}
    >
      <div className="toy-hover-target flex items-center gap-3">
        <ToyIcon name={icon} size={40} tile={false} className="shrink-0" />
        <div className="min-w-0">
          <p className={cx('font-semibold', NOTICE_TONE[tone].title)}>{title}</p>
          <p className="text-[13px] text-muted">{note}</p>
        </div>
      </div>
      {children && <div className="mt-3 flex flex-col">{children}</div>}
    </div>
  );
}

/** Where to go to clear a blocker, as a small button. */
function BlockerAction({ blocker: b, statement: s }: { blocker: Statement['blockers'][number]; statement: Statement }) {
  const look = buttonStyles({ variant: 'secondary', size: 'sm' });
  const arrow = <ArrowRight aria-hidden className="size-4" />;
  if (b.code === 'EARLIER_DRAFT' && b.statementId) {
    return (
      <Link to="/admin/statements/$statementId" params={{ statementId: b.statementId }} className={look}>
        Open It {arrow}
      </Link>
    );
  }
  if (b.code === 'MISSING_RECEIPTS') {
    return (
      <Link to="/admin/expenses" search={{ month: s.month }} className={look}>
        Add Receipts {arrow}
      </Link>
    );
  }
  if (b.code === 'NO_PLAN') {
    return (
      <Link to="/admin/properties/$propertyId" params={{ propertyId: s.property.id }} className={look}>
        Assign a Plan {arrow}
      </Link>
    );
  }
  return null;
}

/** Each step's picture, as on the Statements page's Up Next: a statement, a stamped certificate, coins and a wallet. */
const STEP_ICONS: ToyIconName[] = [
  'notices/monthly-statement',
  'expense-categories/licensing-permits',
  'details/cleaner-pay',
];

/**
 * Draft → Finalized → Released, with who and when: a bar of the steps done, then each step's 3D icon (greyed until
 * it's reached, with a check once it is), the next one marked.
 */
function Progress({ statement: s }: { statement: Statement }) {
  const name = (p: { firstName: string; lastName: string }) => `${p.firstName} ${p.lastName}`;
  const steps = [
    { label: 'Draft started', done: true, detail: `${shortDay(s.created.at)} · ${name(s.created.by)}` },
    {
      label: 'Finalized',
      done: Boolean(s.finalized),
      detail: s.finalized ? `${shortDay(s.finalized.at)} · ${name(s.finalized.by)}` : 'Locks the month’s records',
    },
    {
      label: 'Released',
      done: Boolean(s.released),
      detail: s.released
        ? `Paid ${shortDay(`${s.released.on}T12:00:00Z`)}${s.released.paymentReference ? ` · Ref. ${s.released.paymentReference}` : ''}`
        : 'Records the payout and stores the PDF',
    },
  ];
  const doneCount = steps.filter((step) => step.done).length;
  const next = steps.findIndex((step) => !step.done);
  return (
    <div>
      <p className="flex items-baseline justify-between gap-3 text-xs">
        <span className="font-semibold text-ink">
          {doneCount} of {steps.length} steps done
        </span>
        <span className="text-muted">{doneCount === steps.length ? 'Paid out' : `Next: ${steps[next]!.label}`}</span>
      </p>
      <span aria-hidden className="mt-2 mb-5 grid grid-cols-3 gap-1">
        {steps.map((step) => (
          <span
            key={step.label}
            data-done={step.done}
            className={cx('h-1.5 rounded-full', step.done ? 'bg-primary' : 'bg-ink/[0.07]')}
          />
        ))}
      </span>
      <ol className="flex flex-col">
        {steps.map((step, i) => (
          <li key={step.label} className="toy-hover-target relative flex gap-3 pb-5 last:pb-0">
            {i < steps.length - 1 && (
              <span
                aria-hidden
                className={cx(
                  'absolute top-12 bottom-1 left-[21px]',
                  steps[i + 1]!.done ? 'w-0.5 rounded-full bg-primary' : 'border-l-2 border-dashed border-ink/20',
                )}
              />
            )}
            <span className="relative shrink-0">
              <span className={cx('block transition-[filter,opacity]', !step.done && 'opacity-50 grayscale')}>
                <ToyIcon name={STEP_ICONS[i]!} size={30} />
              </span>
              {step.done && (
                <span
                  aria-hidden
                  className="absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-full border-2 border-surface bg-primary text-primary-ink"
                >
                  <Check className="size-3" strokeWidth={3.5} />
                </span>
              )}
            </span>
            <div className="min-w-0 pt-1">
              <p className={cx('flex items-center gap-2 text-sm font-semibold', step.done ? 'text-ink' : 'text-muted')}>
                {step.label}
                <span className="sr-only">{step.done ? ' (done)' : ' (not yet)'}</span>
                {i === next && (
                  <Pill tone="sky" size="sm">
                    Next
                  </Pill>
                )}
              </p>
              <p className="text-xs text-muted">{step.detail}</p>
            </div>
          </li>
        ))}
      </ol>
      {s.pdf && (
        <div className="mt-5 rounded-inner border border-line-soft bg-ground px-3 py-2.5 text-xs">
          <p className="flex items-center gap-1.5 font-semibold text-ink">
            <ShieldCheck aria-hidden className="size-3.5 text-sky-deep" /> Stored PDF
          </p>
          <p className="mt-1 break-all text-muted">
            SHA-256 <span className="font-mono text-ink">{s.pdf.sha256}</span>
          </p>
        </div>
      )}
    </div>
  );
}

/** Cross-fades to the month's Bookings, which start loading as the pointer or focus arrives. */
function EnterPayouts({ month }: { month: string }) {
  const prefetch = usePrefetchBookingsMonth(month);
  return (
    <Link
      to="/admin/bookings"
      search={{ month }}
      viewTransition
      {...prefetch}
      className={cx(buttonStyles({ variant: 'primary', size: 'sm' }), 'mt-3 self-start')}
    >
      Enter Payouts <ArrowRight aria-hidden className="size-4" />
    </Link>
  );
}
