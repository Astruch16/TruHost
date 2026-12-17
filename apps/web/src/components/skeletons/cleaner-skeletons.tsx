import {
  Skeleton,
  SkeletonButton,
  SkeletonCard,
  SkeletonHeader,
  SkeletonPill,
  SkeletonRows,
  SkeletonText,
} from '../ui/skeleton';
import { TimeOffListSkeleton } from './admin-skeletons';

/*
 * The cleaner pages' and Settings' outlines while they load, in each page's own grid, card titles and spacing. The
 * loading screen and route placeholder show the whole page; the pages show the `…BodySkeleton` while their data
 * loads.
 */

const RAIL_CARD =
  'skeleton-card flex min-w-0 flex-col rounded-card border border-line-soft bg-surface p-4 @2xl/content:p-5';

/** A rail card's heading (components/cleaner/schedule-rail.tsx): its picture, title and a line. */
function RailHeading({ title }: { title: string }) {
  return (
    <div className="flex items-center gap-3">
      <Skeleton className="size-10 shrink-0 rounded-xl" />
      <div className="min-w-0">
        <p className="text-lg font-semibold text-ink">{title}</p>
        <p className="text-xs">
          <SkeletonText className="w-40" />
        </p>
      </div>
    </div>
  );
}

/** The cleaner's schedule: the hero and counts, the week, then the calendar beside the rail. */
export function ScheduleBodySkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-6">
      <div className="grid grid-cols-3 gap-3 @2xl/content:auto-rows-fr @2xl/content:grid-cols-2 @2xl/content:gap-4 @5xl/content:grid-cols-4">
        <div className="skeleton-card col-span-3 flex flex-col rounded-card border-[1.5px] border-primary/40 bg-surface p-6 @2xl/content:col-span-1">
          <p className="text-xs">
            <SkeletonText className="w-32" />
          </p>
          <p className="mt-2 font-display text-[2rem] leading-tight font-semibold">
            <SkeletonText className="w-48" />
          </p>
          <p className="mt-2 text-sm">
            <SkeletonText className="w-40" />
          </p>
          <Skeleton className="mt-auto h-11 w-48 rounded-full" />
        </div>
        {['This Week', 'Next 30 Days', 'Properties'].map((label) => (
          <div
            key={label}
            className="skeleton-card flex min-w-0 flex-col rounded-card border border-line-soft bg-surface p-4 @2xl/content:p-6"
          >
            <Skeleton className="hidden size-10 rounded-xl @2xl/content:block" />
            <p className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase @2xl/content:mt-4 @2xl/content:text-xs">
              {label}
            </p>
            <p className="text-3xl font-bold @2xl/content:text-4xl">
              <SkeletonText className="w-10" />
            </p>
            <p className="hidden text-sm @2xl/content:block">
              <SkeletonText className="w-28" />
            </p>
          </div>
        ))}
      </div>
      <div className="grid grid-flow-row-dense gap-6 @2xl/content:grid-cols-2 @5xl/content:grid-cols-3">
        <div className="skeleton-card col-span-full rounded-card border border-line-soft bg-surface p-4 @2xl/content:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-display text-[1.375rem] leading-tight font-semibold">
                <SkeletonText className="w-32" />
              </p>
              <p className="text-sm">
                <SkeletonText className="w-40" />
              </p>
            </div>
            <div className="flex gap-2">
              <Skeleton className="size-9 rounded-full" />
              <Skeleton className="size-9 rounded-full" />
            </div>
          </div>
          <div className="mt-5 flex flex-col gap-3 @2xl/content:grid @2xl/content:grid-cols-7 @2xl/content:gap-2">
            {Array.from({ length: 7 }, (_, i) => (
              <Skeleton key={i} className="h-16 rounded-inner @2xl/content:h-36" />
            ))}
          </div>
        </div>
        <div className="skeleton-card flex min-w-0 flex-col rounded-card border border-line-soft bg-surface p-4 @2xl/content:row-span-2 @2xl/content:p-5">
          <div className="flex items-center justify-between">
            <Skeleton className="size-9 rounded-full" />
            <Skeleton className="h-4 w-28 rounded-full" />
            <Skeleton className="size-9 rounded-full" />
          </div>
          <div className="mt-3 grid grid-cols-7 gap-1.5">
            {Array.from({ length: 35 }, (_, i) => (
              <Skeleton key={i} className="aspect-square rounded-lg" />
            ))}
          </div>
        </div>
        <div className={`${RAIL_CARD} @5xl/content:col-start-3`}>
          <RailHeading title="Your Properties" />
          <SkeletonRows count={2} className="mt-3 h-14" />
        </div>
        <div
          className={`${RAIL_CARD} @2xl/content:col-span-2 @5xl/content:col-span-1 @5xl/content:col-start-2 @5xl/content:row-span-2`}
        >
          <RailHeading title="Check on Your Next Visit" />
          <Skeleton className="mt-4 h-32 rounded-inner" />
        </div>
        <div className={`${RAIL_CARD} @5xl/content:col-start-3`}>
          <RailHeading title="Recently Done" />
          <SkeletonRows count={2} className="mt-3 h-14" />
        </div>
      </div>
    </div>
  );
}

/** A clean's page: the back link, the blue hero beside its facts, then the steps. */
export function CleanBodySkeleton() {
  return (
    <div aria-hidden className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <p className="text-sm">
        <SkeletonText className="w-28" />
      </p>
      <div className="grid gap-3 @2xl/content:gap-4 @4xl/content:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="skeleton-card flex min-h-56 flex-col gap-3 rounded-card bg-primary/85 p-6 @2xl/content:p-7">
          <Skeleton className="h-3 w-36 rounded-full bg-white/25!" />
          <Skeleton className="h-9 w-[min(100%,18rem)] rounded-full bg-white/25!" />
          <Skeleton className="h-4 w-40 rounded-full bg-white/25!" />
          <Skeleton className="mt-auto h-12 w-48 rounded-full bg-white/25!" />
        </div>
        <div className="grid auto-rows-fr grid-cols-2 gap-3 @2xl/content:gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="skeleton-card flex flex-col gap-2 rounded-card border border-line-soft bg-surface p-4 @2xl/content:p-5"
            >
              <Skeleton className="h-3 w-16 rounded-full" />
              <Skeleton className="h-6 w-24 rounded-full" />
            </div>
          ))}
        </div>
      </div>
      <SkeletonCard>
        <p className="font-display text-[1.375rem] leading-tight font-semibold">
          <SkeletonText className="w-48" />
        </p>
        <div className="mt-5 grid gap-2.5 @3xl/content:grid-cols-5">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-24 rounded-inner" />
          ))}
        </div>
      </SkeletonCard>
    </div>
  );
}

/** A cleaner's property page: Supplies beside Rooms, Address, cleans and damage. */
export function CleanerPropertySkeleton() {
  return (
    <>
      <SkeletonHeader eyebrow="You clean here" title description />
      <div aria-hidden className="grid grid-cols-1 items-start gap-6 @4xl/content:grid-cols-2">
        <SkeletonCard title="Supplies" description>
          <div className="flex flex-col gap-4">
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
          </div>
        </SkeletonCard>
        <div className="grid min-w-0 grid-cols-1 content-start gap-6 @2xl/content:grid-cols-2">
          <SkeletonCard title="Rooms" description>
            <Skeleton className="h-16" />
          </SkeletonCard>
          <SkeletonCard title="Address">
            <Skeleton className="h-32 rounded-inner" />
          </SkeletonCard>
          <SkeletonCard title="Your Cleans Here" className="@2xl/content:col-span-2">
            <Skeleton className="h-24 rounded-inner" />
          </SkeletonCard>
          <SkeletonCard
            title="Damage Reports"
            description
            actions={<SkeletonButton size="sm" className="w-32" />}
            className="@2xl/content:col-span-2"
          >
            <Skeleton className="h-20" />
          </SkeletonCard>
        </div>
      </div>
    </>
  );
}

export function CleanerTimeOffSkeleton() {
  return (
    <>
      <SkeletonHeader
        title="Time Off"
        description="Ask TruHost to keep days free: a holiday, time off, or other work. You’ll see here when it’s approved."
      />
      <div aria-hidden className="grid grid-cols-1 gap-6 @4xl/content:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <SkeletonCard title="Ask for Time Off" description="TruHost will see it and let you know here.">
          <div className="flex flex-col gap-5">
            <div className="grid grid-cols-1 gap-4 @md/content:grid-cols-2">
              <Skeleton className="h-11 rounded-control" />
              <Skeleton className="h-11 rounded-control" />
            </div>
            <div className="grid grid-cols-1 gap-2 @md/content:grid-cols-2">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-14 rounded-inner" />
              ))}
            </div>
            <Skeleton className="h-20 rounded-control" />
            <SkeletonButton className="w-36" />
          </div>
        </SkeletonCard>
        <SkeletonCard title="Your Requests" description="What TruHost decided, and what’s still waiting.">
          <TimeOffListSkeleton />
        </SkeletonCard>
      </div>
    </>
  );
}

/** Settings: the profile banner, then the section list beside the first section's cards. */
export function AccountSkeleton() {
  return (
    <>
      <SkeletonHeader title="Settings" description="Your profile, how you sign in, and how TruHost works for you." />
      <div aria-hidden className="flex flex-col gap-6">
        <AvatarCardSkeleton />
        <div className="grid grid-cols-1 gap-6 @4xl/content:grid-cols-[16rem_minmax(0,1fr)] @4xl/content:gap-8">
          <div className="flex gap-1.5 overflow-hidden @4xl/content:flex-col @4xl/content:gap-0.5 @4xl/content:self-start @4xl/content:rounded-card @4xl/content:border @4xl/content:border-line-soft @4xl/content:bg-surface @4xl/content:p-2">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="flex shrink-0 items-center gap-3 rounded-full border border-line py-1.5 pr-4 pl-1.5 @4xl/content:border-0 @4xl/content:p-2.5"
              >
                <Skeleton className="size-7 rounded-full @4xl/content:size-9 @4xl/content:rounded-[10px]" />
                <div className="flex flex-col gap-1.5">
                  <Skeleton className="h-3 w-20 rounded-full" />
                  <Skeleton className="hidden h-2.5 w-28 rounded-full @4xl/content:block" />
                </div>
              </div>
            ))}
          </div>
          <div className="max-w-4xl min-w-0">
            <SettingsSectionSkeleton />
          </div>
        </div>
      </div>
    </>
  );
}

/** The profile banner (components/settings/avatar-card.tsx) while it loads. */
export function AvatarCardSkeleton() {
  return (
    <div aria-hidden className="skeleton-card relative overflow-hidden rounded-card border border-line-soft bg-surface">
      <div className="h-20 bg-gradient-to-r from-sky-tint to-surface" />
      <div className="flex flex-col gap-4 px-5 pb-5 @xl/content:flex-row @xl/content:items-start @xl/content:gap-5 @2xl/content:px-6 @2xl/content:pb-6">
        <div className="-mt-11 size-24 shrink-0 rounded-full bg-surface p-1">
          <Skeleton className="size-full rounded-full" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2 @xl/content:pt-4">
          <div className="flex items-center gap-3">
            <Skeleton className="h-6 w-44 rounded-full" />
            <SkeletonPill />
          </div>
          <Skeleton className="h-3.5 w-52 rounded-full" />
        </div>
        <SkeletonButton size="sm" className="w-32 @xl/content:mt-4" />
      </div>
    </div>
  );
}

/** A Settings section's cards while it loads: a card of fields, then a card of setting rows. */
export function SettingsSectionSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-6">
      <SkeletonCard title description>
        <div className="grid gap-4 @xl/content:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex flex-col gap-2">
              <Skeleton className="h-3 w-20 rounded-full" />
              <Skeleton className="h-11 rounded-control" />
            </div>
          ))}
        </div>
      </SkeletonCard>
      <SkeletonCard title description>
        <SkeletonRows count={2} className="h-16" />
      </SkeletonCard>
    </div>
  );
}
