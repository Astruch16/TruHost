import { createFileRoute } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { ApiError } from '@truhost/api-client';
import { PropertyCleansCard } from '../../../../components/cleaner/property-cleans';
import { PropertyAddressCard, PropertyRoomsCard } from '../../../../components/property-basics';
import { DamageCard } from '../../../../components/damage/damage-card';
import { NotAvailable } from '../../../../components/shell/not-available';
import { SuppliesCard } from '../../../../components/supplies/supplies-card';
import { ErrorAlert } from '../../../../components/ui/alert';
import { PageHeader } from '../../../../components/ui/page-header';
import { RouteLoading } from '../../../../components/shell/route-loading';
import { propertyRole } from '../../../../lib/access';
import { useApi } from '../../../../lib/api-context';
import { useProperty } from '../../../../lib/property-query';
import { queries } from '../../../../lib/queries';

/**
 * A cleaner's view of a property: supplies (mark how full each one is), damage reports (report guest damage with
 * photos), their next cleans here, address, stay times and rooms. No financial sections, ever.
 */
export const Route = createFileRoute('/_app/cleaner/properties/$propertyId')({
  component: CleanerProperty,
});

function CleanerProperty() {
  const { propertyId } = Route.useParams();
  const api = useApi();
  const me = useQuery(queries.me(api));
  const cleans = me.data ? propertyRole(me.data, propertyId) === 'CLEANER' : false;
  const property = useProperty(propertyId, { enabled: cleans });

  if (!me.data) return <RouteLoading />;
  if (!cleans) return <NotAvailable />;
  if (property.error) {
    return property.error instanceof ApiError && property.error.status === 404 ? (
      <NotAvailable />
    ) : (
      <ErrorAlert error={property.error} />
    );
  }
  if (!property.data) return <RouteLoading />;
  const p = property.data;

  return (
    <>
      <PageHeader eyebrow="You clean here" title={p.name} description={`${p.city}, ${p.province}`} />
      {/* Two balanced columns, wide: the supplies (two tiles a row) on the left; on the right, rooms and address side by
          side, then the next cleans and the damage reports. Narrower, they stack in that order (rooms and address still
          paired on a tablet). No card spans the page. */}
      <div className="grid grid-cols-1 items-start gap-6 @4xl/content:grid-cols-2">
        {/* Wrappers carry the welcome tour's anchors (data-tour) and the grid placement. */}
        <div data-tour="cleaner-supplies" className="min-w-0">
          <SuppliesCard propertyId={propertyId} mode="report" />
        </div>
        <div className="grid min-w-0 grid-cols-1 content-start gap-6 @2xl/content:grid-cols-2">
          {/* Rooms and address share a row, at one height. */}
          <div data-tour="cleaner-rooms" className="min-w-0 [&>*]:h-full">
            <PropertyRoomsCard propertyId={propertyId} />
          </div>
          <div className="min-w-0 [&>*]:h-full">
            <PropertyAddressCard property={p} />
          </div>
          <div className="min-w-0 @2xl/content:col-span-2">
            <PropertyCleansCard propertyId={propertyId} />
          </div>
          <div data-tour="cleaner-damage" className="min-w-0 @2xl/content:col-span-2">
            <DamageCard propertyId={propertyId} canReport />
          </div>
        </div>
      </div>
    </>
  );
}
