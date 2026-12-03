import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { unwrap } from '@truhost/api-client';
import type { RestockItem } from '@truhost/shared';
import { ArrowRight, Check } from 'lucide-react';
import { useApi } from '../../lib/api-context';
import { flowMs } from '../../lib/bar-flow';
import { prefersReducedMotion } from '../../lib/motion';
import { groupByProperty, inCategories, levelText, restockSummary } from '../../lib/supplies';
import { ErrorAlert } from '../ui/alert';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { CategoryHeading } from './category-heading';
import { SupplyBar, SupplyMeta, UrgencyPill } from './supply-bar';
import { SupplyTile } from './supply-tile';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * What needs restocking now, and what's close to it: one full-width card per property (the property with the most
 * urgent item first, as the API orders them), its items as tiles grouped by area, the most urgent first in each.
 * "Restocked" marks an item full, which takes it off the list: its bar fills up to full straight away, and once saved
 * the card fades off and the list refreshes.
 */
export function RestockList({ items }: { items: RestockItem[] }) {
  const api = useApi();
  const qc = useQueryClient();
  // Items restocked here: 'filling' while the bar sweeps to full and it saves, 'leaving' while the card fades off.
  const [restocking, setRestocking] = useState<Record<string, 'filling' | 'leaving'>>({});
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
      // Let the bar finish filling, then fade the card off before the list closes up around it.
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

  return (
    <div className="flex flex-col gap-6">
      <ErrorAlert error={restocked.error} />
      {groupByProperty(items).map(({ property, items: list }) => (
        <Card
          key={property.id}
          title={property.name}
          description={restockSummary(list)}
          actions={
            <Link
              to="/admin/properties/$propertyId"
              params={{ propertyId: property.id }}
              className="inline-flex items-center gap-1 text-sm font-semibold text-primary link-underline"
            >
              All supplies <ArrowRight aria-hidden className="size-3.5" />
            </Link>
          }
        >
          <div className="flex flex-col gap-5">
            {inCategories(list).map((group) => (
              // Each area after the first sits below a thin line.
              <section
                key={group.category}
                aria-label={group.label}
                className="border-t border-line-soft pt-5 first-of-type:border-t-0 first-of-type:pt-0"
              >
                <CategoryHeading category={group.category} label={group.label} count={group.items.length} />
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] items-start gap-3">
                  {group.items.map((item) => {
                    const phase = restocking[item.id];
                    return (
                      <SupplyTile
                        key={item.id}
                        tone={phase ? null : item.urgency === 'SOON' ? null : item.urgency}
                        leaving={phase === 'leaving'}
                      >
                        <span className="flex items-start justify-between gap-2">
                          <span className="min-w-0 pt-0.5 font-semibold text-pretty text-ink">{item.name}</span>
                          <UrgencyPill urgency={item.urgency} />
                        </span>
                        <span className="flex items-center gap-3">
                          <SupplyBar
                            name={item.name}
                            levelPct={phase ? 100 : item.levelPct}
                            // Full is never low; the refreshed list (from the API) takes it off anyway.
                            state={phase ? 'OK' : item.state}
                            thresholdPct={item.thresholdPct}
                            className="min-w-0 flex-1"
                          />
                          <span className="-mt-2 shrink-0 text-sm font-medium text-ink tabular-nums">
                            {levelText(phase ? 100 : item.levelPct)}
                          </span>
                        </span>
                        <SupplyMeta
                          levelPct={item.levelPct}
                          lastCheckedAt={item.lastCheckedAt}
                          thresholdPct={item.thresholdPct}
                          showLevel={false}
                        />
                        <Button
                          size="sm"
                          block
                          className="mt-1"
                          loading={phase !== undefined}
                          disabled={phase !== undefined}
                          onClick={() => restocked.mutate(item)}
                        >
                          <Check aria-hidden className="size-4" /> Restocked
                        </Button>
                      </SupplyTile>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        </Card>
      ))}
    </div>
  );
}
