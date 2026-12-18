import {
  Skeleton,
  SkeletonButton,
  SkeletonCard,
  SkeletonHeader,
  SkeletonKpi,
  SkeletonPill,
  SkeletonRows,
  SkeletonStepper,
  SkeletonTable,
  SkeletonTabs,
  SkeletonText,
} from '../ui/skeleton';

/*
 * The admin pages' outlines while they load, each in its page's own grid, card titles and spacing (see the page's
 * component for the real thing). Shown by the loading screen and the route placeholder (components/shell/
 * page-skeleton.tsx), and, as `…BodySkeleton`, by the pages themselves under their real header while their data
 * loads, so the outline never changes shape between the two.
 */

const KPI_GRID_4 = 'grid grid-cols-2 gap-3 @2xl/content:grid-cols-4 @2xl/content:gap-4';

/** Four figure cards in the pages' shared grid; `chart` when the real ones carry a small chart. */
export function KpiGridSkeleton({
  chart = false,
  count = 4,
  nested = false,
  className = KPI_GRID_4,
}: {
  chart?: boolean;
  nested?: boolean;
  count?: number;
  className?: string;
}) {
  return (
    <div aria-hidden className={className}>
      {Array.from({ length: count }, (_, i) => (
        <SkeletonKpi key={i} chart={chart} nested={nested} className={chart ? 'min-h-36' : 'min-h-28'} />
      ))}
    </div>
  );
}

export function AdminDashboardSkeleton() {
  return (
    <div aria-hidden className="grid gap-6 @[68.75rem]/content:grid-cols-[minmax(0,1fr)_380px]">
      <div className="flex min-w-0 flex-col gap-6">
        <SkeletonCard>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1 basis-72">
              <p className="text-xs font-semibold tracking-[0.12em] uppercase">
                <SkeletonText className="w-28" />
              </p>
              <p className="font-display text-[2.25rem] leading-tight font-semibold">
                <SkeletonText className="w-44" />
              </p>
              <p className="mt-1.5">
                <SkeletonText className="w-96" />
              </p>
            </div>
            <SkeletonStepper />
          </div>
          <div className="mt-6 flex flex-col gap-3">
            <SkeletonTabs count={3} className="self-start" />
            <KpiGridSkeleton chart nested />
          </div>
        </SkeletonCard>
        <SkeletonCard title="Property Performance" description>
          <Skeleton className="h-56 rounded-inner" />
        </SkeletonCard>
        <SkeletonCard title="Revenue Breakdown" description>
          <Skeleton className="h-40" />
        </SkeletonCard>
        <div className="flex flex-col @[68.75rem]/content:flex-1">
          <SkeletonCard title="Needs Attention" className="@[68.75rem]/content:flex-1">
            <SkeletonRows count={3} className="h-14" />
          </SkeletonCard>
        </div>
      </div>
      <div className="grid min-w-0 content-start items-start gap-6 @2xl/content:grid-cols-2 @[68.75rem]/content:flex @[68.75rem]/content:flex-col @[68.75rem]/content:items-stretch">
        <SkeletonCard title="Quick Actions">
          <div className="flex flex-col gap-2">
            <SkeletonButton className="w-full" />
            <SkeletonButton className="w-full" />
          </div>
        </SkeletonCard>
        <SkeletonCard title="Coming Up" description="Next 14 days" link className="@2xl/content:row-span-2">
          <SkeletonRows count={4} className="h-14" />
        </SkeletonCard>
        <SkeletonCard title="Supplies" link>
          <SkeletonRows count={3} />
        </SkeletonCard>
        <div className="min-w-0 @2xl/content:col-span-2 @[68.75rem]/content:relative @[68.75rem]/content:min-h-[24rem] @[68.75rem]/content:flex-1">
          <SkeletonCard
            title="Damage Reports"
            link
            actions={<SkeletonButton size="sm" className="w-36" />}
            className="min-h-48 @[68.75rem]/content:absolute @[68.75rem]/content:inset-0"
          >
            <Skeleton className="h-32 rounded-inner" />
          </SkeletonCard>
        </div>
      </div>
    </div>
  );
}

/** A list page's body: its figure cards, then a card of pill tabs over a table. */
function ListPageBody({ kpis, chart, columns }: { kpis: string; chart: boolean; columns: number }) {
  const count = kpis.includes('grid-cols-3') ? 3 : 4;
  return (
    <div aria-hidden className="flex flex-col gap-6">
      <KpiGridSkeleton chart={chart} count={count} className={kpis} />
      <SkeletonCard>
        <div className="flex flex-col gap-4">
          <SkeletonTabs count={4} className="self-start" />
          <SkeletonTable columns={columns} rows={5} />
        </div>
      </SkeletonCard>
    </div>
  );
}

export function AdminBookingsSkeleton() {
  return (
    <>
      <SkeletonHeader
        title="Bookings"
        description="Stays overlapping the month. Enter each payout and cleaning fee as they arrive."
        actions={
          <>
            <SkeletonStepper />
            <SkeletonButton className="w-36" />
          </>
        }
      />
      <ListPageBody kpis={KPI_GRID_4} chart columns={8} />
    </>
  );
}

export function AdminExpensesSkeleton() {
  return (
    <>
      <SkeletonHeader
        title="Expenses"
        description="Purchases for each property, dated by receipt. Owner-borne ones are deducted on statements."
        actions={
          <>
            <SkeletonStepper />
            <SkeletonButton className="w-36" />
          </>
        }
      />
      <ListPageBody kpis="grid gap-3 @2xl/content:grid-cols-3 @2xl/content:gap-4" chart columns={6} />
    </>
  );
}

/** A month calendar's grid: weekday row, then five weeks of day cells at the calendar's roomy height. */
export function MonthGridSkeleton() {
  return (
    <div aria-hidden className="overflow-hidden rounded-inner border border-line">
      <div className="grid grid-cols-7 border-b border-line px-3 py-2.5">
        {Array.from({ length: 7 }, (_, i) => (
          <Skeleton key={i} className="h-2.5 w-8 rounded-full" />
        ))}
      </div>
      {Array.from({ length: 5 }, (_, w) => (
        <div key={w} className="grid min-h-[92px] grid-cols-7 border-b border-line-soft last:border-b-0">
          {Array.from({ length: 7 }, (_, d) => (
            <div key={d} className="border-r border-line-soft p-2 last:border-r-0">
              <Skeleton className="size-5 rounded-full" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function AdminCalendarSkeleton() {
  return (
    <>
      <SkeletonHeader
        title="Calendar"
        description
        actions={
          <>
            <SkeletonStepper />
            <SkeletonButton className="w-36" />
          </>
        }
      />
      <div aria-hidden className="flex flex-col gap-6">
        <KpiGridSkeleton chart />
        <div className="grid grid-cols-1 items-start gap-6 @[68.75rem]/content:grid-cols-[minmax(0,1fr)_340px]">
          <SkeletonCard title actions={<SkeletonPill className="w-40" />}>
            <MonthGridSkeleton />
          </SkeletonCard>
          <SkeletonCard title="Arrivals and Departures" description>
            <SkeletonRows count={6} className="h-14" />
          </SkeletonCard>
        </div>
      </div>
    </>
  );
}

/** Damage reports: four counts, then a card of tabs over photo cards. */
export function DamageBodySkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-6">
      <KpiGridSkeleton />
      <SkeletonCard>
        <div className="flex flex-col gap-4">
          <SkeletonTabs count={5} className="self-start" />
          <PhotoCardGridSkeleton />
        </div>
      </SkeletonCard>
    </div>
  );
}

/** The damage grid's photo cards (components/damage/damage-grid.tsx), as many as fill two rows. */
export function PhotoCardGridSkeleton() {
  return (
    <div
      aria-hidden
      className="grid grid-cols-1 gap-4 @lg/content:grid-cols-2 @4xl/content:grid-cols-3 @6xl/content:grid-cols-4"
    >
      {Array.from({ length: 4 }, (_, i) => (
        <div
          key={i}
          className={
            i === 0
              ? 'overflow-hidden rounded-inner bg-surface shadow-card-inner'
              : i === 1
                ? 'hidden overflow-hidden rounded-inner bg-surface shadow-card-inner @lg/content:block'
                : i === 2
                  ? 'hidden overflow-hidden rounded-inner bg-surface shadow-card-inner @4xl/content:block'
                  : 'hidden overflow-hidden rounded-inner bg-surface shadow-card-inner @6xl/content:block'
          }
        >
          <Skeleton className="aspect-[16/9] rounded-none" />
          <div className="flex flex-col gap-2 p-3.5">
            <Skeleton className="h-3.5 w-2/3 rounded-full" />
            <Skeleton className="h-3 w-1/3 rounded-full" />
            <SkeletonPill className="mt-1 w-24" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function AdminDamageSkeleton() {
  return (
    <>
      <SkeletonHeader
        title="Damage Reports"
        description="Guest damage reported by cleaners and TruHost, with photos, for claims with the booking sites."
        actions={<SkeletonButton className="w-40" />}
      />
      <DamageBodySkeleton />
    </>
  );
}

/** Plan cards, in the Plans page's grid. */
export function PlansBodySkeleton() {
  return (
    <div aria-hidden className="grid grid-cols-1 gap-4 @3xl/content:grid-cols-2 @6xl/content:grid-cols-3">
      {[0, 1].map((i) => (
        <SkeletonCard key={i}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-2">
              <p className="font-display text-[1.375rem] leading-tight font-semibold">
                <SkeletonText className="w-32" />
              </p>
              <SkeletonPill className="w-24" />
            </div>
            <Skeleton className="h-6 w-11 rounded-full" />
          </div>
          <div className="mt-5 flex flex-col gap-2.5">
            <Skeleton className="h-3 w-full rounded-full" />
            <Skeleton className="h-3 w-4/5 rounded-full" />
          </div>
          <SkeletonRows count={2} className="mt-4 h-12" />
        </SkeletonCard>
      ))}
    </div>
  );
}

export function AdminPlansSkeleton() {
  return (
    <>
      <SkeletonHeader
        title="Plans"
        description="Management plans and the properties on each. Turn a plan off to stop offering it; its rate is locked once a property uses it."
        actions={<SkeletonButton className="w-32" />}
      />
      <PlansBodySkeleton />
    </>
  );
}

/** A property card (components/property-card.tsx): photo, name and city, the stay figures. */
function PropertyCardSkeleton({ className }: { className?: string }) {
  return (
    <div className={className}>
      <div className="flex h-full flex-col overflow-hidden rounded-inner bg-surface shadow-card-inner">
        <Skeleton className="aspect-[16/10] rounded-none" />
        <div className="flex flex-col gap-3 p-4">
          <Skeleton className="h-4 w-2/3 rounded-full" />
          <Skeleton className="h-3 w-1/3 rounded-full" />
          <div className="mt-2 grid grid-cols-3 gap-2">
            <Skeleton className="h-12 rounded-inner" />
            <Skeleton className="h-12 rounded-inner" />
            <Skeleton className="h-12 rounded-inner" />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Admin Properties: four counts, then the filter row over property cards. */
export function AdminPropertiesBodySkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-6">
      <KpiGridSkeleton />
      <SkeletonCard>
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SkeletonTabs count={4} />
            <Skeleton className="h-11 w-full rounded-control @xl/content:w-72" />
          </div>
          <div className="grid grid-cols-1 gap-4 @xl/content:grid-cols-2 @5xl/content:grid-cols-3 @[100rem]/content:grid-cols-4">
            <PropertyCardSkeleton />
            <PropertyCardSkeleton className="hidden @xl/content:block" />
            <PropertyCardSkeleton className="hidden @5xl/content:block" />
            <PropertyCardSkeleton className="hidden @[100rem]/content:block" />
          </div>
        </div>
      </SkeletonCard>
    </div>
  );
}

export function AdminPropertiesSkeleton() {
  return (
    <>
      <SkeletonHeader
        title="Properties"
        description="Every property TruHost manages."
        actions={<SkeletonButton className="w-36" />}
      />
      <AdminPropertiesBodySkeleton />
    </>
  );
}

/** An admin property's page: header with its buttons, then the cards in the page's rows. */
export function AdminPropertySkeleton() {
  return (
    <>
      <SkeletonHeader
        eyebrow="Property details"
        title
        description
        actions={
          <>
            <SkeletonButton className="w-28" />
            <SkeletonButton className="w-32" />
            <SkeletonButton className="w-24" />
            <SkeletonButton className="w-24" />
          </>
        }
      />
      <div aria-hidden className="flex flex-col gap-6">
        <div className="grid gap-6 @[68.75rem]/content:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <SkeletonCard
            title="Cover Photo"
            description="Shown on property cards. Landscape photos work best."
            actions={<SkeletonButton size="sm" className="w-32" />}
          >
            <Skeleton className="aspect-[16/9] max-h-96 rounded-inner" />
          </SkeletonCard>
          <SkeletonCard title="Details" actions={<SkeletonButton size="sm" className="w-28" />}>
            <div className="grid gap-2.5 @md:grid-cols-2">
              {Array.from({ length: 8 }, (_, i) => (
                <Skeleton key={i} className="h-14 rounded-inner" />
              ))}
            </div>
          </SkeletonCard>
        </div>
        <div className="grid gap-6 @4xl/content:grid-cols-2">
          <SkeletonCard
            title="Rooms"
            description="The walkthrough: cleaners photograph rooms in this order, and owners see photos the same way."
          >
            <Skeleton className="h-40" />
          </SkeletonCard>
          <SkeletonCard title="Damage Reports" description actions={<SkeletonButton size="sm" className="w-32" />}>
            <Skeleton className="h-20" />
          </SkeletonCard>
        </div>
        <SkeletonCard title="Supplies" description>
          <div className="flex flex-col gap-4">
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
          </div>
        </SkeletonCard>
      </div>
    </>
  );
}

/** Statements: four counts, then By Property beside Month Progress. */
export function StatementsBodySkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-6">
      <KpiGridSkeleton />
      <div className="grid grid-cols-1 items-start gap-6 @[84rem]/content:grid-cols-[minmax(0,1fr)_22rem]">
        <SkeletonCard title="By Property" description actions={<SkeletonStepper />}>
          <div className="flex flex-col gap-4">
            <SkeletonTabs count={4} className="self-start" />
            <SkeletonTable columns={7} rows={5} rowClass="h-16" />
          </div>
        </SkeletonCard>
        <SkeletonCard title="Month Progress" description>
          <Skeleton className="h-2.5 rounded-full" />
          <SkeletonRows count={4} className="mt-3 h-11" />
        </SkeletonCard>
      </div>
    </div>
  );
}

export function AdminStatementsSkeleton() {
  return (
    <>
      <SkeletonHeader
        title="Statements"
        description="Each property’s monthly owner statement: review the draft, finalize it, then release the payout."
        actions={<SkeletonButton className="w-64" />}
      />
      <StatementsBodySkeleton />
    </>
  );
}

/** A statement's page (admin or owner): back link and header, then its sections beside Summary. */
export function StatementSkeleton({ owner = false }: { owner?: boolean }) {
  return (
    <div aria-hidden>
      <p className="mb-3 text-sm">
        <SkeletonText className="w-40" />
      </p>
      <SkeletonHeader
        eyebrow
        title
        description={owner ? undefined : true}
        actions={<SkeletonButton className="w-36" />}
      />
      <div className="grid items-start gap-6 @5xl/content:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="order-first flex flex-col gap-6 @5xl/content:order-last">
          <SkeletonCard title="Summary">
            <SkeletonRows count={5} className="h-10" />
          </SkeletonCard>
          <SkeletonCard title={owner ? 'Paid' : 'Progress'}>
            <SkeletonRows count={2} className="h-10" />
          </SkeletonCard>
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <SkeletonCard title="Stays" description>
            <SkeletonTable columns={5} rows={4} />
          </SkeletonCard>
          <SkeletonCard title="Expenses" description>
            <SkeletonTable columns={4} rows={2} />
          </SkeletonCard>
        </div>
      </div>
    </div>
  );
}

/** Restock: three counts, then the tabs row over each property's supplies. */
export function SuppliesBodySkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-6">
      <KpiGridSkeleton count={3} className="grid grid-cols-1 gap-3 @xl/content:grid-cols-3 @2xl/content:gap-4" />
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SkeletonTabs count={4} />
          <SkeletonButton size="sm" className="w-28" />
        </div>
        {[0, 1].map((i) => (
          <SkeletonCard key={i} title>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] items-start gap-4">
              <Skeleton className="h-20 rounded-inner" />
              <Skeleton className="h-20 rounded-inner" />
              <Skeleton className="h-20 rounded-inner" />
            </div>
          </SkeletonCard>
        ))}
      </div>
    </div>
  );
}

export function AdminSuppliesSkeleton() {
  return (
    <>
      <SkeletonHeader
        title="Supplies"
        description="What needs restocking now, and what’s close to it. Mark an item restocked once it’s topped up."
      />
      <SuppliesBodySkeleton />
    </>
  );
}

export function AdminTeamSkeleton() {
  return (
    <>
      <SkeletonHeader title="Team" description="Admins, owners and cleaners. TruHost is invite-only." />
      <div aria-hidden className="flex flex-col gap-6">
        <SkeletonCard title="Invite Someone" description="They’ll get an email with a link to create their account.">
          <div className="grid max-w-5xl gap-4 @xl/content:grid-cols-2 @4xl/content:grid-cols-3">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="flex flex-col gap-2">
                <Skeleton className="h-3 w-20 rounded-full" />
                <Skeleton className="h-11 rounded-control" />
              </div>
            ))}
            <div className="@xl/content:col-span-2 @4xl/content:col-span-3">
              <SkeletonButton className="w-32" />
            </div>
          </div>
        </SkeletonCard>
        <div className="grid items-start gap-6 @[76rem]/content:grid-cols-2">
          <SkeletonCard title="People">
            <SkeletonTable columns={4} rows={4} rowClass="h-16" />
          </SkeletonCard>
          <SkeletonCard title="Invites">
            <SkeletonTable columns={4} rows={2} rowClass="h-16" />
          </SkeletonCard>
        </div>
      </div>
    </>
  );
}

/** Time off requests: two cards a row on a wide pane. */
export function TimeOffListSkeleton() {
  return (
    <div aria-hidden className="grid grid-cols-1 gap-3 @3xl/content:grid-cols-2">
      {[0, 1].map((i) => (
        <SkeletonCard key={i} inner className="min-h-40">
          <div className="flex items-center gap-3">
            <Skeleton className="size-10 rounded-full" />
            <div className="flex flex-1 flex-col gap-1.5">
              <Skeleton className="h-3.5 w-1/2 rounded-full" />
              <Skeleton className="h-3 w-1/3 rounded-full" />
            </div>
            <SkeletonPill />
          </div>
          <Skeleton className="mt-4 h-12 rounded-inner" />
        </SkeletonCard>
      ))}
    </div>
  );
}

export function AdminTimeOffSkeleton() {
  return (
    <>
      <SkeletonHeader
        title="Time Off"
        description="Days cleaners have asked to keep free. Approve or decline them, and reassign any cleans they’d miss."
      />
      <SkeletonCard>
        <div className="flex flex-col gap-4">
          <SkeletonTabs count={3} className="self-start" />
          <TimeOffListSkeleton />
        </div>
      </SkeletonCard>
    </>
  );
}
