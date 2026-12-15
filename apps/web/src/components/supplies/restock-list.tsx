import { Link } from '@tanstack/react-router';
import { useId, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { unwrap } from '@truhost/api-client';
import type { Property, RestockItem, RestockUrgency } from '@truhost/shared';
import { ArrowRight, Check, ChevronDown, ChevronsDownUp, ChevronsUpDown } from 'lucide-react';
import { useApi } from '../../lib/api-context';
import { useAdminPropertyLooks } from '../../lib/property-looks';
import { flowMs } from '../../lib/bar-flow';

import { cx } from '../../lib/cx';
import { prefersReducedMotion } from '../../lib/motion';
import {
  checkedAgo,
  groupByProperty,
  inCategories,
  latestCheck,
  levelText,
  urgencyCounts,
  URGENCY_LABELS,
  type RestockFilter,
} from '../../lib/supplies';
import { ErrorAlert } from '../ui/alert';
import { AnimatedHeight } from '../ui/animated-height';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { EmptyState } from '../ui/empty-state';
import { Pill } from '../ui/pill';
import { PillTabs } from '../ui/pill-tabs';
import { PropertyPhoto } from '../ui/property-photo';
import { CategoryHeading } from './category-heading';
import { SupplyBar, SupplyMeta, UrgencyPill } from './supply-bar';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** What a property card shows about the property itself: where it is and its picture. */
type PropertyLook = Pick<Property, 'id' | 'city' | 'province' | 'coverPhoto'>;

const URGENCIES: readonly RestockUrgency[] = ['OUT', 'LOW', 'SOON'];
/** Each urgency's pill tone, as on an item's own pill (UrgencyPill). */
const TONE = { OUT: 'rose', LOW: 'amber', SOON: 'blue' } as const;
/** "2 out", "1 running low", "3 low soon". */
const countLabel = (u: RestockUrgency, n: number) => `${n} ${URGENCY_LABELS[u]}`;

/**
 * What needs restocking now, and what's close to it, one collapsible card per property (the property with the most
 * urgent item first, as the API orders them). A toggle above narrows the list to what's out, running low or low soon,
 * and a button opens or closes every card at once.
 *
 * A card's header is its toggle: the property's picture, name and town, when it was last checked, and how many items
 * are out, running low and low soon, so a closed card still says what it holds. Open, its items sit in a panel per
 * area (bathroom, kitchen, ...), the most urgent first in each, one row per item: name and where it stands, how much
 * is left, its bar, when it was checked, and a round tick to mark it restocked.
 *
 * The tick marks an item restocked (full), which takes it off the list: its bar fills up to full straight away, and once saved
 * the row fades off and the list refreshes.
 */
export function RestockList({ items, properties }: { items: RestockItem[]; properties?: readonly PropertyLook[] }) {
  const api = useApi();
  const qc = useQueryClient();
  // Items restocked here: 'filling' while the bar sweeps to full and it saves, 'leaving' while the row fades off.
  const [restocking, setRestocking] = useState<Record<string, 'filling' | 'leaving'>>({});
  const [filter, setFilter] = useState<RestockFilter>('ALL');
  // Cards closed here; every card starts open.
  const [closed, setClosed] = useState<ReadonlySet<string>>(() => new Set());
  const mark = (id: string, phase: 'filling' | 'leaving' | null) =>
    setRestocking((prev) => {
      const next = { ...prev };
      if (phase) next[id] = phase;
      else delete next[id];
      return next;
    });
  const restocked = useMutation({
    mutationFn: async (item: RestockItem) => {
      const started = performance.now();
      mark(item.id, 'filling');
      try {
        await unwrap(
          api.POST('/v1/properties/{id}/supply-statuses', {
            params: { path: { id: item.property.id } },
            body: { readings: [{ supplyItemId: item.id, levelPct: 100, note: null }] },
          }),
        );
      } catch (error) {
        mark(item.id, null);
        throw error;
      }
      // Let the bar finish filling, then fade the row off before the list closes up around it.
      if (!prefersReducedMotion()) {
        await wait(Math.max(0, flowMs(item.levelPct, 100) + 150 - (performance.now() - started)));
        mark(item.id, 'leaving');
        await wait(300);
      }
    },
    onSettled: (_data, _error, item) =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ['supplies'] }),
        qc.invalidateQueries({ queryKey: ['me', 'notifications'] }),
      ]).finally(() => mark(item.id, null)),
  });

  const counts = urgencyCounts(items);
  const propertyLooks = useAdminPropertyLooks(properties ?? []);
  const colors = propertyLooks.colors;
  const groups = groupByProperty(items)
    .map((g) => ({
      ...g,
      // An item being restocked stays until it has faded off, whatever the filter.
      shown: g.items.filter((i) => filter === 'ALL' || i.urgency === filter || restocking[i.id]),
    }))
    .filter((g) => g.shown.length > 0);
  const anyOpen = groups.some((g) => !closed.has(g.property.id));
  const toggle = (id: string) =>
    setClosed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PillTabs
          label="Show"
          value={filter}
          onChange={setFilter}
          options={[
            { key: 'ALL', label: 'All', count: items.length },
            ...URGENCIES.map((u) => ({ key: u, label: URGENCY_LABELS[u], count: counts[u] })),
          ]}
        />
        {groups.length > 1 && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setClosed(anyOpen ? new Set(groups.map((g) => g.property.id)) : new Set())}
          >
            {anyOpen ? (
              <>
                <ChevronsDownUp aria-hidden className="size-4" /> Collapse All
              </>
            ) : (
              <>
                <ChevronsUpDown aria-hidden className="size-4" /> Expand All
              </>
            )}
          </Button>
        )}
      </div>
      <ErrorAlert error={restocked.error} />
      {groups.length === 0 ? (
        <Card>
          <EmptyState title={`Nothing ${filter === 'ALL' ? 'to show' : URGENCY_LABELS[filter].toLowerCase()}`}>
            Choose All to see everything that needs restocking or is close to it.
          </EmptyState>
        </Card>
      ) : (
        groups.map(({ property, items: all, shown }, index) => {
          const i = properties?.findIndex((p) => p.id === property.id) ?? -1;
          const look = i === -1 ? undefined : properties?.[i];
          return (
            <PropertySupplies
              key={property.id}
              property={property}
              place={look?.city ? `${look.city}, ${look.province}` : null}
              photo={{
                url: look?.coverPhoto?.thumbUrl ?? null,
                scene: i === -1 ? index : propertyLooks.rank(property.id),
                color: colors.get(property.id),
              }}
              all={all}
              items={shown}
              open={!closed.has(property.id)}
              onToggle={() => toggle(property.id)}
              restocking={restocking}
              onRestocked={(item) => restocked.mutate(item)}
            />
          );
        })
      )}
    </div>
  );
}

/** One property's card: a header that opens and closes it, then its items in a panel per area. */
function PropertySupplies({
  property,
  place,
  photo,
  all,
  items,
  open,
  onToggle,
  restocking,
  onRestocked,
}: {
  property: RestockItem['property'];
  place: string | null;
  photo: { url: string | null; scene: number; color: string | undefined };
  /** Everything on the list at this property (the header's counts); `items` is what the filter leaves. */
  all: RestockItem[];
  items: RestockItem[];
  open: boolean;
  onToggle: () => void;
  restocking: Record<string, 'filling' | 'leaving'>;
  onRestocked: (item: RestockItem) => void;
}) {
  const bodyId = useId();
  const counts = urgencyCounts(all);
  const checked = latestCheck(all);
  const meta = [place, checked && checkedAgo(new Date(checked))].filter(Boolean).join(' · ');

  return (
    <section
      data-property={property.id}
      className="overflow-hidden rounded-card border border-line-soft bg-surface shadow-[0_1px_2px_rgba(26,29,33,0.04)]"
    >
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={onToggle}
          className="group flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-ground/60 focus-visible:bg-ground/60 focus-visible:outline-none @2xl/content:px-6"
        >
          <PropertyPhoto url={photo.url} scene={photo.scene} color={photo.color} className="size-11" />
          <span className="flex min-w-0 flex-1 flex-col gap-1.5 @xl/content:flex-row @xl/content:items-center @xl/content:gap-4">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-display text-[1.25rem] leading-tight font-semibold text-ink">
                {property.name}
              </span>
              {meta && <span className="mt-0.5 block text-[13px] font-normal text-pretty text-muted">{meta}</span>}
            </span>
            <span className="flex flex-wrap gap-1.5 @xl/content:justify-end">
              {URGENCIES.filter((u) => counts[u] > 0).map((u) => (
                <Pill key={u} tone={TONE[u]}>
                  <span className="figure">{countLabel(u, counts[u])}</span>
                </Pill>
              ))}
            </span>
          </span>
          <span
            aria-hidden
            className="grid size-8 shrink-0 place-items-center rounded-full text-muted transition-colors group-hover:bg-surface group-hover:text-ink"
          >
            <ChevronDown className={cx('size-5 transition-transform duration-200', open && 'rotate-180')} />
          </span>
        </button>
      </h2>
      <AnimatedHeight>
        {open && (
          <div id={bodyId} className="border-t border-line-soft px-5 pt-5 pb-4 @2xl/content:px-6">
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] items-start gap-4">
              {inCategories(items).map((group) => (
                <section
                  key={group.category}
                  aria-label={group.label}
                  className="rounded-inner bg-ground/70 p-3 pt-3.5 ring-1 ring-line-soft"
                >
                  <div className="px-1">
                    <CategoryHeading category={group.category} label={group.label} count={group.items.length} />
                  </div>
                  <ul className="flex flex-col rounded-inner bg-surface ring-1 ring-line-soft">
                    {group.items.map((item) => (
                      <SupplyRow
                        key={item.id}
                        item={item}
                        phase={restocking[item.id]}
                        onRestocked={() => onRestocked(item)}
                      />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
            <div className="mt-4 flex justify-end">
              <Link
                to="/admin/properties/$propertyId"
                params={{ propertyId: property.id }}
                className="inline-flex items-center gap-1 text-sm font-semibold text-primary link-underline"
              >
                All Supplies at {property.name} <ArrowRight aria-hidden className="size-3.5" />
              </Link>
            </div>
          </div>
        )}
      </AnimatedHeight>
    </section>
  );
}

/**
 * One item: its name and where it stands with a round tick beside them (marks it restocked), then its bar and how much
 * is left, then when it was checked and its restock point.
 */
function SupplyRow({
  item,
  phase,
  onRestocked,
}: {
  item: RestockItem;
  phase: 'filling' | 'leaving' | undefined;
  onRestocked: () => void;
}) {
  const level = phase ? 100 : item.levelPct;
  return (
    <li
      data-supply={item.id}
      className={cx(
        'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-3.5 py-3 transition-opacity duration-300',
        'border-line-soft not-first:border-t',
        phase === 'leaving' && 'opacity-0',
      )}
    >
      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-semibold text-pretty text-ink">{item.name}</span>
        {!phase && <UrgencyPill urgency={item.urgency} />}
      </span>
      {/* A small round tick in green: tinted on hover, filled once tapped while it saves and the row goes. */}
      <button
        type="button"
        aria-label={`Restocked: ${item.name}`}
        title="Mark restocked"
        disabled={phase !== undefined}
        aria-busy={phase !== undefined || undefined}
        onClick={onRestocked}
        className={cx(
          // Lifts on hover and settles when pressed, like the app's buttons.
          'btn-motion relative grid size-8 shrink-0 place-items-center rounded-full border',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-deep',
          phase
            ? 'cursor-progress border-green-deep bg-green-deep text-white'
            : 'border-green-deep bg-surface text-green-deep hover:bg-green-deep/10 active:bg-green-deep/20',
        )}
      >
        <Check aria-hidden className="size-4" strokeWidth={2.5} />
      </button>
      <span className="col-span-2 flex items-center gap-3">
        <SupplyBar
          name={item.name}
          levelPct={level}
          // Full is never low; the refreshed list (from the API) takes it off anyway.
          state={phase ? 'OK' : item.state}
          thresholdPct={item.thresholdPct}
          className="min-w-0 flex-1"
        />
        <span className="-mt-2 w-16 shrink-0 text-right text-sm font-medium whitespace-nowrap text-ink tabular-nums">
          {levelText(level)}
        </span>
      </span>
      <span className="col-span-2 -mt-1">
        <SupplyMeta
          levelPct={item.levelPct}
          lastCheckedAt={item.lastCheckedAt}
          thresholdPct={item.thresholdPct}
          showLevel={false}
        />
      </span>
    </li>
  );
}
