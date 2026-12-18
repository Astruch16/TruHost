import { useState } from 'react';
import type { OwnerSupplies, RestockUrgency } from '@truhost/shared';
import { useSpotlight, useSpotlightRequest } from '../../lib/spotlight';
import { cardLinkStyles } from '../../lib/styles';
import { checkedAgo, restockSummary } from '../../lib/supplies';
import { SuppliesIllustration } from '../illustrations/supplies';
import { SupplyLevelRow } from '../supplies/supply-level-row';
import { Card } from '../ui/card';
import { CardLinkLabel } from '../ui/card-link';
import { EmptyState } from '../ui/empty-state';

/** Items shown before "See All": everything that needs restocking, then enough to make this many rows. */
const SHOWN = 5;

type Item = OwnerSupplies['properties'][number]['items'][number] & { propertyName: string };

/** Out, running low, low soon, then everything else (each property's list is already in that order). */
const RANK = { OUT: 0, LOW: 1, SOON: 2 } as const;

/**
 * The owner's supplies, laid out as the admin dashboard's Supplies card: what needs restocking under the title, then one row per item (its name, and its property across several; its level over a small bar),
 * the ones to restock first, and when the cleaners last checked at the foot. "See All" opens the rest in place: owners
 * have no Supplies page of their own.
 */
export function OwnerSuppliesCard({ data }: { data: OwnerSupplies }) {
  const many = data.properties.length > 1;
  const items: Item[] = data.properties
    .flatMap((p) => p.items.map((i) => ({ ...i, propertyName: p.property.name })))
    .sort((a, b) => (a.urgency ? RANK[a.urgency] : 3) - (b.urgency ? RANK[b.urgency] : 3));
  const [all, setAll] = useState(false);
  const urgent = items.filter((i) => i.urgency !== null).length;
  const shown = all ? items : items.slice(0, Math.max(SHOWN, urgent));
  // A notification asked for an item tucked behind "See All": open the list so it can be shown.
  const wanted = useSpotlightRequest();
  if (!all && wanted !== null && !shown.some((i) => i.id === wanted) && items.some((i) => i.id === wanted))
    setAll(true);
  const hidden = items.length - shown.length;

  const lastChecked = data.properties
    .map((p) => p.lastCheckedAt)
    .filter((t): t is string => t !== null)
    .sort()
    .at(-1);
  // As the admin card: what needs restocking, short enough to keep "See All" beside the title.
  const summary = restockSummary(items.filter((i) => i.urgency !== null) as { urgency: RestockUrgency }[]);
  const foot = [hidden > 0 && `+${hidden} more`, lastChecked && checkedAgo(new Date(lastChecked))]
    .filter(Boolean)
    .join(' · ');

  const toggle = (hidden > 0 || all) && (
    <button
      type="button"
      aria-expanded={all}
      aria-controls="owner-supplies-list"
      onClick={() => setAll(!all)}
      className={cardLinkStyles}
    >
      <CardLinkLabel arrow={false}>{all ? 'Show Fewer' : 'See All'}</CardLinkLabel>
    </button>
  );
  return (
    <Card
      title="Supplies"
      description={items.length === 0 ? undefined : summary || 'All stocked'}
      link={toggle || undefined}
      tour="owner-supplies"
    >
      {items.length === 0 ? (
        <EmptyState size="compact" illustration={<SuppliesIllustration />} title="No supplies tracked yet">
          TruHost will list the supplies kept at your property here, with how full each one is.
        </EmptyState>
      ) : (
        <>
          <ul id="owner-supplies-list" aria-label="Supplies" className="flex flex-col divide-y divide-line-soft">
            {shown.map((item) => (
              <Row key={item.id} item={item} showProperty={many} />
            ))}
          </ul>
          {foot && <p className="mt-3 text-sm text-muted">{foot}</p>}
        </>
      )}
    </Card>
  );
}

/** One item, lit up and brought into view when a notification about it is opened. */
function Row({ item, showProperty }: { item: Item; showProperty: boolean }) {
  const { ref, lit } = useSpotlight<HTMLLIElement>(item.id);
  return <SupplyLevelRow item={item} propertyName={showProperty ? item.propertyName : undefined} ref={ref} lit={lit} />;
}
