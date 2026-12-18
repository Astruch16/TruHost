import { useQuery } from '@tanstack/react-query';
import { useApi } from '../../lib/api-context';
import { cx } from '../../lib/cx';
import { greeting } from '../../lib/owner';
import { usePrefetchOwnerScopes } from '../../lib/owner-prefetch';
import { queries } from '../../lib/queries';
import { switchingStyles } from '../../lib/styles';
import { LoadError } from '../ui/alert';
import { Card } from '../ui/card';
import { PageHeader } from '../ui/page-header';
import { SkeletonCard, SkeletonRows } from '../ui/skeleton';
import { ComingUpCard, MonthEarningsHero, NetByMonthChart, ThisMonthCard } from './home-cards';
import { GoodToKnowCard } from './good-to-know';
import { OwnerSuppliesCard } from './supplies-card';
import { YearToDateCard } from './year-card';
import { OwnerHomeBodySkeleton } from '../skeletons/owner-skeletons';

/**
 * The owner's home: the latest released statement, this month so far (estimated), the year to date, net by month,
 * the next stays and anything worth knowing. `propertyId` is the switcher's choice (null: every property they own).
 */
export function OwnerHomePage({
  firstName,
  propertyId,
  propertyName,
  month,
  onMonthChange,
}: {
  firstName: string;
  propertyId: string | null;
  /** The chosen property's name, or null for all of them. */
  propertyName: string | null;
  /** The month the earnings card shows; null: the latest released one (or this month before the first release). */
  month: string | null;
  onMonthChange: (month: string) => void;
}) {
  const api = useApi();
  const home = useQuery(queries.ownerHome(api, propertyId));
  const supplies = useQuery(queries.ownerSupplies(api, propertyId));
  const owned = useQuery(queries.ownerProperties(api));
  // Switching property: the page stays on screen, softly dimmed, until the next property's figures arrive.
  const switching = home.isPlaceholderData || supplies.isPlaceholderData;
  usePrefetchOwnerScopes(
    api,
    owned.data?.items.map((p) => p.id) ?? [],
    propertyId,
    home.isSuccess && !home.isPlaceholderData,
  );
  const h = home.data;
  const shown = month ?? h?.latest?.month ?? h?.month ?? null;
  const earnings = useQuery({
    ...queries.ownerMonth(api, shown ?? '', propertyId),
    enabled: shown !== null,
  });
  const many = (h?.properties ?? 1) > 1;

  return (
    <>
      <PageHeader
        eyebrow={greeting()}
        title={firstName}
        description={propertyName ? `Here’s how ${propertyName} is doing.` : 'Here’s how your properties are doing.'}
      />
      {home.error ? (
        <LoadError what="your home page" onRetry={() => void home.refetch()} retrying={home.isFetching} />
      ) : !h ? (
        <div role="status" aria-label="Loading your home page">
          <OwnerHomeBodySkeleton />
        </div>
      ) : (
        <div className={cx('flex flex-col gap-6', switchingStyles(switching))} aria-busy={switching || undefined}>
          <MonthEarningsHero
            month={shown ?? h.month}
            onMonthChange={onMonthChange}
            data={earnings.data}
            loading={earnings.isFetching}
            firstStatementExpected={h.latest ? null : h.thisMonth.statementExpected}
          />
          {/*
            Wide: two columns that end level. The chart, last in the main column, grows to the bottom of the rail when
            the rail is taller; the rail's last card grows to the bottom of the main column when that is.
          */}
          <div className="grid items-start gap-6 @5xl/content:grid-cols-[minmax(0,1fr)_24rem] @5xl/content:items-stretch">
            <div className="flex min-w-0 flex-col gap-6">
              <ThisMonthCard m={h.thisMonth} />
              <YearToDateCard ytd={h.yearToDate} month={h.month} />
              <NetByMonthChart months={h.netByMonth} className="@5xl/content:flex-1" />
            </div>
            <div className="flex flex-col gap-6 @5xl/content:[&>:last-child]:flex-1">
              <ComingUpCard items={h.comingUp} showProperty={many} />
              {/* Under Coming Up, as the admin dashboard keeps its Supplies card in the rail. */}
              {supplies.error ? (
                <Card title="Supplies">
                  <LoadError what="supplies" onRetry={() => void supplies.refetch()} retrying={supplies.isFetching} />
                </Card>
              ) : supplies.data ? (
                <OwnerSuppliesCard data={supplies.data} />
              ) : (
                <SkeletonCard title="Supplies" link>
                  <SkeletonRows count={3} />
                </SkeletonCard>
              )}
              {h.goodToKnow.length > 0 && <GoodToKnowCard items={h.goodToKnow} showProperty={many} />}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
