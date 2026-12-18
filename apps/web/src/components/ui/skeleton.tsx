import type { ReactNode } from 'react';
import { cx } from '../../lib/cx';

/** Placeholder block while data loads. A soft light sweeps over it; static under reduced motion. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cx('animate-skeleton rounded-control-sm bg-line-soft', className)} />;
}

/**
 * A placeholder for a line of text, set inside the text's own element (a heading, a paragraph) so the line keeps
 * the real text's height and nothing shifts when the words arrive. `className` sets its width (`w-40`, `w-2/3`).
 */
export function SkeletonText({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cx(
        'inline-block h-[0.72em] max-w-full animate-skeleton rounded-full bg-line-soft align-middle',
        className,
      )}
    />
  );
}

/** A button's placeholder, at a real button's height (`sm`: 36px, `md`: 44px). `className` sets its width. */
export function SkeletonButton({ size = 'md', className }: { size?: 'sm' | 'md'; className?: string }) {
  return (
    <Skeleton
      className={cx(
        'bg-line/80!',
        size === 'md' ? 'h-11 rounded-control' : 'h-9 rounded-control-sm',
        className ?? 'w-28',
      )}
    />
  );
}

/**
 * A page header (components/ui/page-header.tsx) while the page loads, in the same type and spacing. Text passed as a
 * string shows as it will (a page's title is known before its data); `true` shows a placeholder line instead.
 */
export function SkeletonHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string | true;
  title: string | true;
  description?: string | true;
  actions?: ReactNode;
}) {
  return (
    <div aria-hidden className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-1 text-xs font-semibold tracking-[0.12em] text-muted uppercase">
            {eyebrow === true ? <SkeletonText className="w-24" /> : eyebrow}
          </p>
        )}
        <h1 className="font-display text-[1.75rem] leading-tight font-semibold tracking-[-0.015em] text-ink @2xl/content:text-[2.25rem]">
          {title === true ? <SkeletonText className="w-44" /> : title}
        </h1>
        {description && (
          <p className="mt-1.5 text-base text-muted">
            {description === true ? <SkeletonText className="w-80" /> : description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/**
 * A card (components/ui/card.tsx) while its contents load: the same surface, padding and header band, lifted off the
 * page with a soft shadow. Title and description follow SkeletonHeader's rule (a string as it will read, `true` a
 * placeholder line).
 */
export function SkeletonCard({
  title,
  description,
  actions,
  link,
  inner = false,
  className,
  children,
}: {
  title?: string | true;
  description?: string | true;
  actions?: ReactNode;
  /** As Card's `link`: a short line at the right end of the title's line. */
  link?: boolean;
  inner?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const hasHeader = title || description || actions || link;
  return (
    <div
      aria-hidden
      className={cx(
        'bg-surface',
        inner
          ? 'rounded-inner p-4 shadow-card-inner'
          : 'rounded-card p-5 shadow-card @2xl/content:p-6 @[100rem]/content:p-7',
        className,
      )}
    >
      {hasHeader && (
        <div
          className={cx(
            'flex flex-wrap items-start justify-between gap-3',
            Boolean(children) &&
              (inner
                ? '-mx-4 mb-4 border-b border-line-soft px-4 pb-3'
                : '-mx-5 mb-5 border-b border-line-soft px-5 pb-4 @2xl/content:-mx-6 @2xl/content:px-6 @[100rem]/content:-mx-7 @[100rem]/content:px-7'),
          )}
        >
          <div className="min-w-0 flex-1">
            {(title || link) && (
              <div className="flex items-baseline justify-between gap-3">
                {title && (
                  <p
                    className={cx(
                      'font-display font-semibold tracking-[-0.01em] text-ink',
                      inner ? 'text-lg' : 'text-[1.375rem] leading-tight',
                    )}
                  >
                    {title === true ? <SkeletonText className="w-40" /> : title}
                  </p>
                )}
                {link && (
                  // In a line of small text, so it sits on the title's baseline as the real link does.
                  <span className="ml-auto shrink-0 text-sm">
                    <SkeletonText className="w-16" />
                  </span>
                )}
              </div>
            )}
            {description && (
              <p className="mt-1 text-[13px] leading-relaxed text-muted">
                {description === true ? <SkeletonText className="w-56" /> : description}
              </p>
            )}
          </div>
          {actions && <div className="flex max-w-full shrink-0 flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </div>
  );
}

/** `count` placeholder rows, each `className` tall (a list or table body), split by hairlines like the real rows. */
export function SkeletonRows({ count, className = 'h-12' }: { count: number; className?: string }) {
  return (
    <div aria-hidden className="flex flex-col divide-y divide-line-soft">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={cx('flex items-center gap-3', className)}>
          <Skeleton className="size-8 shrink-0 rounded-full" />
          <Skeleton className={cx('h-3.5', ['w-2/5', 'w-1/3', 'w-1/2', 'w-1/4'][i % 4])} />
          <Skeleton className="ml-auto h-3.5 w-16" />
        </div>
      ))}
    </div>
  );
}

/** A status pill's placeholder (components/ui/pill.tsx). */
export function SkeletonPill({ className }: { className?: string }) {
  return <Skeleton className={cx('h-6 rounded-full', className ?? 'w-20')} />;
}

/** The month stepper (components/ui/month-stepper.tsx) while the page loads: the same pill, arrows and width. */
export function SkeletonStepper() {
  return (
    <div
      aria-hidden
      className="inline-flex items-center gap-1 rounded-control bg-surface p-1 shadow-[0_1px_2px_rgba(26,29,33,0.04)] ring-1 ring-line"
    >
      <Skeleton className="size-9 rounded-[calc(var(--radius-control)-4px)]" />
      <div className="grid min-h-9 min-w-36 place-items-center">
        <Skeleton className="h-3.5 w-24 rounded-full" />
      </div>
      <Skeleton className="size-9 rounded-[calc(var(--radius-control)-4px)]" />
    </div>
  );
}

/** Pill tabs (components/ui/pill-tabs.tsx) while the page loads: the same track, `count` options. */
export function SkeletonTabs({ count, className }: { count: number; className?: string }) {
  return (
    <div
      aria-hidden
      className={cx(
        'flex max-w-full gap-1 overflow-hidden rounded-full bg-ground p-0.5 ring-1 ring-line-soft',
        className,
      )}
    >
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="grid h-7 place-items-center px-3">
          <Skeleton className={cx('h-2.5 rounded-full', ['w-14', 'w-20', 'w-16', 'w-12', 'w-10'][i % 5])} />
        </div>
      ))}
    </div>
  );
}

/**
 * A figure card (components/dashboard/kpi-card.tsx) while it loads: label, figure and support line in the card's
 * padding, and a small chart's room when the real card has one. Its pages size it with `className` (a min height).
 */
export function SkeletonKpi({
  chart = false,
  nested = false,
  className,
}: {
  chart?: boolean;
  /** As KpiCard's `nested`: inside a card. */
  nested?: boolean;
  className?: string;
}) {
  return (
    <div
      aria-hidden
      className={cx(
        'flex min-w-0 flex-col gap-1.5 bg-surface px-4 py-4 @2xl/content:px-[22px] @2xl/content:py-5',
        nested ? 'rounded-inner shadow-card-inner' : 'rounded-card shadow-card',
        className,
      )}
    >
      <p className="text-sm font-bold">
        <SkeletonText className="w-2/3" />
      </p>
      <p className="text-[1.625rem] leading-[1.15] font-bold">
        <SkeletonText className="w-1/2" />
      </p>
      <p className="text-[13px]">
        <SkeletonText className="w-3/5" />
      </p>
      {chart && <Skeleton className="mt-auto h-7 w-full rounded-md" />}
    </div>
  );
}

/** A table (components/ui/table.tsx) while it loads: a header row of `columns`, then `rows` rows `rowClass` tall. */
export function SkeletonTable({
  columns,
  rows,
  rowClass = 'h-[3.75rem]',
}: {
  columns: number;
  rows: number;
  rowClass?: string;
}) {
  return (
    <div aria-hidden className="flex flex-col">
      <div className="flex items-center gap-6 border-b border-line py-3">
        {Array.from({ length: columns }, (_, i) => (
          <Skeleton
            key={i}
            className={cx('h-2.5 rounded-full', i === 0 ? 'w-24' : 'w-14', i > 3 && 'hidden @3xl/content:block')}
          />
        ))}
      </div>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className={cx('flex items-center gap-3 border-b border-line-soft last:border-b-0', rowClass)}>
          <Skeleton className="size-9 shrink-0 rounded-full" />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Skeleton className={cx('h-3 rounded-full', ['w-40', 'w-32', 'w-48', 'w-36'][i % 4])} />
            <Skeleton className="h-2.5 w-20 rounded-full" />
          </div>
          <Skeleton className="hidden h-3 w-16 rounded-full @2xl/content:block" />
          <Skeleton className="hidden h-3 w-16 rounded-full @3xl/content:block" />
          <SkeletonPill className="w-16" />
        </div>
      ))}
    </div>
  );
}

/** Full-area loading state with an accessible label. */
export function LoadingBlock({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" aria-label={label} className="flex flex-col gap-3">
      <Skeleton className="h-6 w-1/3" />
      <Skeleton className="h-24" />
      <Skeleton className="h-24" />
    </div>
  );
}
