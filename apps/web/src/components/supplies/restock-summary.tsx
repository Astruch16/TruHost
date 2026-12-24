import type { RestockItem } from '@truhost/shared';
import { checkedAgo, levelText, supplyName } from '../../lib/supplies';
import { KpiCard } from '../dashboard/kpi-card';
import { Point } from '../dashboard/kpi-charts';

/** The most marks a strip draws; beyond that it's a full strip. */
const MAX_MARKS = 24;

/**
 * Supplies at a glance, above the list: how many items are out, running low, and low soon (each as a count and a
 * strip with one mark per item), in the states the API gave them. Hovering a mark shows its item, as the dashboard's
 * strips show a day.
 */
export function RestockSummary({ items }: { items: RestockItem[] }) {
  const of = (u: RestockItem['urgency']) => items.filter((i) => i.urgency === u);
  const where = (group: RestockItem[]) => {
    const n = new Set(group.map((i) => i.property.id)).size;
    return n > 1 ? `Across ${n} Properties` : null;
  };
  const outItems = of('OUT');
  const lowItems = of('LOW');
  const soonItems = of('SOON');
  const out = outItems.length;
  const low = lowItems.length;
  const soon = soonItems.length;
  return (
    <div className="grid grid-cols-1 gap-3 @xl/content:grid-cols-3 @2xl/content:gap-4">
      <KpiCard
        label="Out"
        value={out}
        support={where(outItems) ?? (out ? 'Restock These First' : 'Nothing Has Run Out')}
        chart={<Marks items={outItems} color="var(--color-rose-mid)" />}
      />
      <KpiCard
        label="Low"
        value={low}
        support={where(lowItems) ?? (low ? 'At or Below Their Restock Point' : 'Nothing at Its Restock Point')}
        chart={<Marks items={lowItems} color="var(--color-amber-mid)" />}
      />
      <KpiCard
        label="Running Low"
        value={soon}
        support={where(soonItems) ?? (soon ? 'Within a Quarter of Their Restock Point' : 'Nothing Close Yet')}
        chart={<Marks items={soonItems} color="var(--color-blue-deep)" />}
      />
    </div>
  );
}

/** A filled mark: grows a little while its point is hovered, as the dashboard's marks do. */
const MARK =
  'h-1.5 w-full origin-center rounded-[2px] transition-transform duration-150 group-hover/pt:scale-y-[1.6] group-hover/pt:brightness-110';

/**
 * One mark per item, so the tiles compare at a glance (as the dashboard's strips do for days). Hovering a mark shows
 * the item it stands for: its name, the property, how much is left against its restock point, and when it was last
 * checked. With more items than marks, the last mark stands for the rest and lists them.
 */
function Marks({ items, color }: { items: RestockItem[]; color: string }) {
  const overflow = items.length > MAX_MARKS;
  const shown = overflow ? items.slice(0, MAX_MARKS - 1) : items;
  const rest = overflow ? items.slice(MAX_MARKS - 1) : [];
  const now = new Date();
  return (
    <span aria-hidden className="flex gap-0.5">
      {Array.from({ length: MAX_MARKS }, (_, i) => {
        const item = shown[i];
        const at = (i + 0.5) / MAX_MARKS;
        if (item) {
          return (
            <Point
              key={i}
              title={supplyName(item.name)}
              lines={[
                item.property.name,
                `${levelText(item.levelPct)} · restock at ${item.thresholdPct}%`,
                ...(item.lastCheckedAt ? [checkedAgo(new Date(item.lastCheckedAt), now)] : []),
              ]}
              at={at}
              className="flex-1"
            >
              <span data-mark className={MARK} style={{ background: color }} />
            </Point>
          );
        }
        if (rest.length > 0 && i === MAX_MARKS - 1) {
          // The names that fit, then how many are left over.
          const named = rest.slice(0, 5).map((r) => `${supplyName(r.name)}, ${r.property.name}`);
          return (
            <Point
              key={i}
              title={`${rest.length} more`}
              lines={rest.length > named.length ? [...named, `and ${rest.length - named.length} more`] : named}
              at={at}
              className="flex-1"
            >
              <span data-mark className={MARK} style={{ background: color }} />
            </Point>
          );
        }
        // Nothing here: a plain mark of the track, with nothing to say.
        return (
          <span key={i} className="flex h-4 flex-1 items-center">
            <span className="h-1.5 w-full rounded-[2px] bg-line-soft" />
          </span>
        );
      })}
    </span>
  );
}
