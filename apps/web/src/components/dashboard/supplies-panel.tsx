import { Link } from '@tanstack/react-router';
import type { RestockItem } from '@truhost/shared';
import { cardLinkStyles } from '../../lib/styles';
import { restockSummary } from '../../lib/supplies';
import { AllClearIllustration } from '../illustrations/all-clear';
import { SupplyLevelRow } from '../supplies/supply-level-row';
import { Card } from '../ui/card';
import { CardLinkLabel } from '../ui/card-link';
import { EmptyState } from '../ui/empty-state';

/** The most this card lists; the Supplies page has the rest. */
const SHOWN = 5;

/**
 * Dashboard: a compact look at supplies. What needs restocking ("9 to Restock · 8 Running Low"), then the five most urgent
 * items (as the API orders them), each with its property and level. "See all" opens the Supplies page.
 */
export function SuppliesPanel({ items, showProperty }: { items: RestockItem[]; showProperty: boolean }) {
  const shown = items.slice(0, SHOWN);
  const more = items.length - shown.length;
  const link = (
    <Link to="/admin/supplies" className={cardLinkStyles}>
      <CardLinkLabel>See All</CardLinkLabel>
    </Link>
  );
  return (
    <Card title="Supplies" description={restockSummary(items) || undefined} link={link}>
      {items.length === 0 ? (
        <EmptyState size="compact" illustration={<AllClearIllustration />} title="All stocked">
          Nothing is at or near its restock point. Low supplies will show up here.
        </EmptyState>
      ) : (
        <>
          <ul aria-label="Most urgent" className="flex flex-col divide-y divide-line-soft">
            {shown.map((item) => (
              <SupplyLevelRow key={item.id} item={item} propertyName={showProperty ? item.property.name : undefined} />
            ))}
          </ul>
          {more > 0 && (
            <p className="mt-3 text-sm text-muted">
              +{more} More in{' '}
              <Link to="/admin/supplies" className="font-semibold text-primary link-underline">
                Supplies
              </Link>
            </p>
          )}
        </>
      )}
    </Card>
  );
}
