import { createFileRoute } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { RestockList } from '../../../components/supplies/restock-list';
import { RestockSummary } from '../../../components/supplies/restock-summary';
import { LoadError } from '../../../components/ui/alert';
import { Card } from '../../../components/ui/card';
import { EmptyState } from '../../../components/ui/empty-state';
import { PageHeader } from '../../../components/ui/page-header';
import { useApi } from '../../../lib/api-context';
import { queries } from '../../../lib/queries';
import { useScope } from '../../../lib/scope';
import { SuppliesBodySkeleton } from '../../../components/skeletons/admin-skeletons';

/**
 * Supplies across the properties (or the one chosen in the switcher): what needs restocking now, and what's close to
 * it. Each property's own page has its full supplies list.
 */
export const Route = createFileRoute('/_app/admin/supplies')({
  component: Supplies,
});

function Supplies() {
  const api = useApi();
  const restock = useQuery(queries.restock(api));
  // Each property's town and picture, for its card's header (the cards show without them while they load).
  const properties = useQuery(queries.properties(api));
  const { propertyId } = useScope();
  const items = (restock.data?.items ?? []).filter((i) => !propertyId || i.property.id === propertyId);

  return (
    <>
      <PageHeader
        title="Supplies"
        description="What needs restocking now, and what’s close to it. Mark an item restocked once it’s topped up."
      />
      {restock.error ? (
        <LoadError what="supplies" onRetry={() => void restock.refetch()} retrying={restock.isFetching} />
      ) : !restock.data ? (
        <div role="status" aria-label="Loading supplies">
          <SuppliesBodySkeleton />
        </div>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState title="All stocked">
            Nothing {propertyId ? 'at this property' : 'at your properties'} is at or near its restock point.
          </EmptyState>
        </Card>
      ) : (
        <div className="flex flex-col gap-6">
          <RestockSummary items={items} />
          <RestockList items={items} properties={properties.data?.items} />
        </div>
      )}
    </>
  );
}
