import type { Property } from '@truhost/shared';
import { CoverPhotoCard } from '../cover-photo-card';
import { DamageCard } from '../damage/damage-card';
import { PropertyDetailsCard } from '../property-details-card';
import { RoomsCard } from '../rooms/rooms-card';
import { SuppliesCard } from '../supplies/supplies-card';
import { MembersCard } from './members-card';
import { PlanDetail } from './plan-detail';

/**
 * The admin property page below its header: the cover photo beside the Details card (its management plan among the
 * details), then rooms beside damage reports, then supplies, then who has access.
 */
export function AdminPropertySections({
  property,
  sceneIndex,
  onEdit,
}: {
  property: Property;
  /** Picks the illustrated scene shown without a photo; null while the property list loads. */
  sceneIndex: number | null;
  onEdit: () => void;
}) {
  const propertyId = property.id;
  return (
    <div className="flex flex-col gap-6">
      {/* Side by side, both cards end level: the cover photo grows to Details' height, however much it holds. */}
      <div className="grid gap-6 @[68.75rem]/content:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <CoverPhotoCard property={property} sceneIndex={sceneIndex} />
        <PropertyDetailsCard property={property} onEdit={onEdit} plan={<PlanDetail propertyId={propertyId} />} />
      </div>
      <div className="grid gap-6 @4xl/content:grid-cols-2">
        <RoomsCard propertyId={propertyId} layout={property} />
        <DamageCard propertyId={propertyId} canReport />
      </div>
      <SuppliesCard propertyId={propertyId} mode="manage" />
      <MembersCard propertyId={propertyId} defaultCleanerId={property.defaultCleanerId ?? null} />
    </div>
  );
}
