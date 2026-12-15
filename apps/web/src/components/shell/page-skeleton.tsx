import { pageSkeletonKind, type PageSkeletonKind } from '../../lib/page-skeleton';
import {
  AdminBookingsSkeleton,
  AdminCalendarSkeleton,
  AdminDamageSkeleton,
  AdminDashboardSkeleton,
  AdminExpensesSkeleton,
  AdminPlansSkeleton,
  AdminPropertiesSkeleton,
  AdminPropertySkeleton,
  AdminStatementsSkeleton,
  AdminSuppliesSkeleton,
  AdminTeamSkeleton,
  AdminTimeOffSkeleton,
  KpiGridSkeleton,
  StatementSkeleton,
} from '../skeletons/admin-skeletons';
import {
  AccountSkeleton,
  CleanBodySkeleton,
  CleanerPropertySkeleton,
  CleanerTimeOffSkeleton,
  ScheduleBodySkeleton,
} from '../skeletons/cleaner-skeletons';
import {
  MyPropertiesSkeleton,
  OwnerCalendarSkeleton,
  OwnerCareSkeleton,
  OwnerDamageSkeleton,
  OwnerHomeSkeleton,
  OwnerStatementSkeleton,
  OwnerStatementsSkeleton,
  PropertyPageSkeleton,
} from '../skeletons/owner-skeletons';
import { SkeletonCard, SkeletonHeader, SkeletonRows, Skeleton } from '../ui/skeleton';

const PAGES: Record<Exclude<PageSkeletonKind, 'generic'>, () => React.JSX.Element> = {
  'admin-dashboard': AdminDashboardSkeleton,
  'admin-bookings': AdminBookingsSkeleton,
  'admin-calendar': AdminCalendarSkeleton,
  'admin-expenses': AdminExpensesSkeleton,
  'admin-damage': AdminDamageSkeleton,
  'admin-plans': AdminPlansSkeleton,
  'admin-properties': AdminPropertiesSkeleton,
  'admin-property': AdminPropertySkeleton,
  'admin-statements': AdminStatementsSkeleton,
  'admin-statement': () => <StatementSkeleton />,
  'admin-supplies': AdminSuppliesSkeleton,
  'admin-team': AdminTeamSkeleton,
  'admin-time-off': AdminTimeOffSkeleton,
  'owner-home': OwnerHomeSkeleton,
  'owner-calendar': OwnerCalendarSkeleton,
  'owner-care': OwnerCareSkeleton,
  'owner-damage': OwnerDamageSkeleton,
  'owner-statements': OwnerStatementsSkeleton,
  'owner-statement': OwnerStatementSkeleton,
  properties: MyPropertiesSkeleton,
  property: PropertyPageSkeleton,
  'cleaner-schedule': ScheduleBodySkeleton,
  'cleaner-clean': CleanBodySkeleton,
  'cleaner-property': CleanerPropertySkeleton,
  'cleaner-time-off': CleanerTimeOffSkeleton,
  account: AccountSkeleton,
};

/**
 * The outline of the page at `pathname` while it loads: that page's own header, grid and cards (see
 * lib/page-skeleton.ts for which page an address is), so the real page lands on it without anything moving. An
 * address with no outline of its own gets a general one.
 */
export function PageSkeleton({ pathname }: { pathname: string }) {
  const kind = pageSkeletonKind(pathname);
  const Page = kind === 'generic' ? GenericSkeleton : PAGES[kind];
  return (
    <div aria-hidden>
      <Page />
    </div>
  );
}

/** A page's outline when we can't tell which page it is: header, a row of figure cards, a wide card and a side card. */
function GenericSkeleton() {
  return (
    <>
      <SkeletonHeader eyebrow title description />
      <div className="flex flex-col gap-6">
        <KpiGridSkeleton />
        <div className="grid gap-6 @[68.75rem]/content:grid-cols-[minmax(0,1fr)_380px]">
          <SkeletonCard title description>
            <Skeleton className="h-48 rounded-inner" />
          </SkeletonCard>
          <SkeletonCard title>
            <SkeletonRows count={3} />
          </SkeletonCard>
        </div>
      </div>
    </>
  );
}
