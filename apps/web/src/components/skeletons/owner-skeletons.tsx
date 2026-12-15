import {
  Skeleton,
  SkeletonButton,
  SkeletonCard,
  SkeletonHeader,
  SkeletonKpi,
  SkeletonPill,
  SkeletonRows,
  SkeletonStepper,
  SkeletonTabs,
  SkeletonText,
} from '../ui/skeleton';
import { MonthGridSkeleton, PhotoCardGridSkeleton, StatementSkeleton } from './admin-skeletons';

/*
 * The owner portal's and My Properties' outlines while they load, in each page's own grid, card titles and spacing.
 * The loading screen and route placeholder show the whole page; the pages show the `…BodySkeleton` under their real
 * header while their data loads.
 */

/** Owner home: the month's earnings, then the month and year beside Coming Up and Supplies. */
export function OwnerHomeBodySkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-6">
      <SkeletonCard>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm font-bold tracking-[0.12em] uppercase">
              <SkeletonText className="w-44" />
            </p>
            <SkeletonPill />
          </div>
          <SkeletonStepper />
        </div>
        <p className="mt-5 text-sm">
          <SkeletonText className="w-28" />
        </p>
        <p className="mt-2 text-[2.75rem] leading-none font-bold @2xl/content:text-[3.5rem]">
          <SkeletonText className="w-56" />
        </p>
        <div className="mt-6 grid grid-cols-2 gap-3 @2xl/content:grid-cols-4 @2xl/content:gap-4">
          {[0, 1, 2, 3].map((i) => (
            <SkeletonKpi key={i} chart className="min-h-36" />
          ))}
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <SkeletonButton className="w-40" />
          <SkeletonButton className="w-36" />
        </div>
      </SkeletonCard>
      <div className="grid items-start gap-6 @5xl/content:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <SkeletonCard title="Month at a Glance" description actions={<SkeletonPill />}>
            <p className="text-sm">
              <SkeletonText className="w-36" />
            </p>
            <p className="text-[2rem] leading-tight font-bold">
              <SkeletonText className="w-40" />
            </p>
            <Skeleton className="mt-4 h-2.5 rounded-full" />
            <Skeleton className="mt-4 h-14 rounded-inner" />
          </SkeletonCard>
          <SkeletonCard>
            <div className="mb-5">
              <p className="text-xs font-semibold tracking-[0.12em] uppercase">
                <SkeletonText className="w-24" />
              </p>
              <p className="mt-1 font-display text-[1.5rem] leading-tight font-semibold">
                <SkeletonText className="w-48" />
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 @3xl/content:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-28 rounded-inner" />
              ))}
            </div>
          </SkeletonCard>
        </div>
        <div className="flex flex-col gap-6">
          <SkeletonCard title="Coming Up" actions={<SkeletonText className="w-20" />}>
            <SkeletonRows count={3} className="h-16" />
          </SkeletonCard>
          <SkeletonCard title="Supplies">
            <SkeletonRows count={3} />
          </SkeletonCard>
        </div>
      </div>
    </div>
  );
}

export function OwnerHomeSkeleton() {
  return (
    <>
      <SkeletonHeader eyebrow title description />
      <OwnerHomeBodySkeleton />
    </>
  );
}

export function OwnerCalendarSkeleton() {
  return (
    <>
      <SkeletonHeader
        title="Calendar"
        description="Guest stays, your own stays and blocked dates. Tap a stay for its details."
      />
      <SkeletonCard>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <SkeletonStepper />
        </div>
        <MonthGridSkeleton />
      </SkeletonCard>
    </>
  );
}

export function OwnerCareSkeleton() {
  return (
    <>
      <SkeletonHeader title="Care" description="Before-and-after photos from every clean, room by room." />
      <SkeletonCard>
        <div className="flex flex-col items-center gap-3 py-10">
          <Skeleton className="size-20 rounded-full" />
          <Skeleton className="h-4 w-40 rounded-full" />
          <Skeleton className="h-3 w-64 rounded-full" />
        </div>
      </SkeletonCard>
    </>
  );
}

export function OwnerDamageSkeleton() {
  return (
    <>
      <SkeletonHeader
        title="Damage"
        description="Damage found at your property after a stay, with photos, and how each claim with the booking site is going."
      />
      <OwnerDamageBodySkeleton />
    </>
  );
}

export function OwnerDamageBodySkeleton() {
  return (
    <SkeletonCard>
      <div className="flex flex-col gap-4">
        <SkeletonTabs count={3} className="self-start" />
        <PhotoCardGridSkeleton />
      </div>
    </SkeletonCard>
  );
}

const STATEMENT_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,17.5rem),1fr))] gap-4';

/** The owner's statement cards, in the Statements page's grid. */
export function OwnerStatementsBodySkeleton() {
  return (
    <SkeletonCard>
      <div className="flex flex-col gap-4">
        <SkeletonTabs count={2} className="self-start" />
        <div className={STATEMENT_GRID}>
          {[0, 1, 2].map((i) => (
            <SkeletonCard key={i} inner className="flex min-h-52 flex-col">
              <div className="flex items-start justify-between">
                <Skeleton className="size-[30px] rounded-lg" />
                <SkeletonPill />
              </div>
              <p className="mt-3 text-lg">
                <SkeletonText className="w-32" />
              </p>
              <div className="mt-auto flex items-end justify-between border-t border-line-soft pt-3">
                <div className="flex flex-col gap-2">
                  <Skeleton className="h-2.5 w-20 rounded-full" />
                  <Skeleton className="h-6 w-28 rounded-full" />
                </div>
                <SkeletonButton size="sm" className="w-16" />
              </div>
            </SkeletonCard>
          ))}
        </div>
      </div>
    </SkeletonCard>
  );
}

export function OwnerStatementsSkeleton() {
  return (
    <>
      <SkeletonHeader
        title="Statements"
        description="Your monthly statements, once TruHost has released the payout. Each one has a PDF for your records."
      />
      <OwnerStatementsBodySkeleton />
    </>
  );
}

export function OwnerStatementSkeleton() {
  return <StatementSkeleton owner />;
}

const PROPERTIES_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,19rem),1fr))] gap-5';

/** My Properties' cards (components/properties/my-property-card.tsx). */
export function MyPropertiesBodySkeleton() {
  return (
    <div aria-hidden className={PROPERTIES_GRID}>
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="skeleton-card flex h-full flex-col overflow-hidden rounded-card border border-line-soft bg-surface"
        >
          <Skeleton className="aspect-[16/10] rounded-none" />
          <div className="flex flex-col gap-3 p-5">
            <Skeleton className="h-5 w-2/3 rounded-full" />
            <Skeleton className="h-4 w-1/3 rounded-full" />
            <SkeletonPill className="w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function MyPropertiesSkeleton() {
  return (
    <>
      <SkeletonHeader title="My Properties" />
      <MyPropertiesBodySkeleton />
    </>
  );
}

/** A property's page for its owner: the photo hero, then Your Month and the lists beside the details. */
export function PropertyPageSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-6">
      <div className="skeleton-card relative overflow-hidden rounded-card bg-line-soft">
        <Skeleton className="absolute inset-0 rounded-none" />
        <div className="relative flex min-h-64 flex-col justify-between gap-6 p-5 @2xl/content:min-h-80 @2xl/content:p-7">
          <SkeletonPill className="w-28 bg-white/70!" />
          <div className="flex flex-col gap-3">
            <Skeleton className="h-9 w-[min(100%,20rem)] rounded-full bg-white/70!" />
            <Skeleton className="h-4 w-40 rounded-full bg-white/70!" />
          </div>
        </div>
      </div>
      <div className="grid grid-cols-1 items-start gap-6 @[68.75rem]/content:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-6">
          <SkeletonCard title="Your Month" description actions={<SkeletonStepper />}>
            <div className="flex flex-col gap-4">
              <Skeleton className="h-28 rounded-inner" />
              <Skeleton className="h-24 rounded-inner" />
            </div>
          </SkeletonCard>
          <div className="grid grid-cols-1 gap-6 @[100rem]/content:grid-cols-2">
            <SkeletonCard title="Stays" description>
              <Skeleton className="h-32" />
            </SkeletonCard>
            <SkeletonCard title="Expenses" description>
              <Skeleton className="h-24" />
            </SkeletonCard>
          </div>
        </div>
        <div className="grid min-w-0 grid-cols-1 content-start gap-6 @2xl/content:grid-cols-2 @[68.75rem]/content:grid-cols-1">
          <SkeletonCard title="Management Fee">
            <Skeleton className="h-16" />
          </SkeletonCard>
          <SkeletonCard title="Details">
            <div className="grid gap-2.5 @md:grid-cols-2">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-12 rounded-inner" />
              ))}
            </div>
          </SkeletonCard>
          <SkeletonCard title="Rooms">
            <Skeleton className="h-16" />
          </SkeletonCard>
        </div>
      </div>
    </div>
  );
}
