import type { SupplyCategory } from '@truhost/shared';
import type { ToyIconName } from '../../lib/toy-icons';
import { ToyIcon } from '../ui/toy-icon';

/** An area's heading in a list of supplies: its icon, its name and how many items are listed under it. */
export function CategoryHeading({
  category,
  label,
  count,
}: {
  category: SupplyCategory;
  label: string;
  count: number;
}) {
  return (
    <h3 className="mb-3 flex items-center gap-2.5 text-base font-bold text-ink">
      <CategoryIcon category={category} />
      {label}{' '}
      <span className="figure text-sm font-medium text-muted">
        {count} {count === 1 ? 'item' : 'items'}
      </span>
    </h3>
  );
}

/** Each area's 3D icon: the room it's kept in, the spray bottle (cleaning supplies) for cleaning, the box for the rest. */
const AREA_TOY_ICON: Record<SupplyCategory, ToyIconName> = {
  BATHROOM: 'rooms/bathroom',
  KITCHEN: 'rooms/kitchen',
  LAUNDRY: 'rooms/laundry',
  CLEANING: 'expense-categories/supplies',
  OTHER: 'empty-states/no-supplies',
};

/** An area's icon: its 3D icon at heading size, without a tile, still. */
export function CategoryIcon({ category, size = 20 }: { category: SupplyCategory; size?: number }) {
  return <ToyIcon name={AREA_TOY_ICON[category]} size={size} tile={false} motion="none" className="shrink-0" />;
}
