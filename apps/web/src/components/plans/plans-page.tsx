import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { unwrap } from '@truhost/api-client';
import type { Plan } from '@truhost/shared';
import { Plus } from 'lucide-react';
import { useApi } from '../../lib/api-context';
import { propertyColors } from '../../lib/cleans';
import { groupPlans } from '../../lib/plans';
import { queries } from '../../lib/queries';
import { LoadError } from '../ui/alert';
import { Button } from '../ui/button';
import { ConfirmDialog } from '../ui/dialog';
import { PageHeader } from '../ui/page-header';
import { Skeleton } from '../ui/skeleton';
import { PlanCard, type PlanPropertyLook } from './plan-card';
import { PlanDialog } from './plan-dialog';

const GRID = 'grid grid-cols-1 gap-4 @3xl/content:grid-cols-2 @6xl/content:grid-cols-3';

/**
 * Admins: the management plans, a card each with its rate and the properties on it now. Plans are added and edited
 * in a dialog; archived plans sit in their own group underneath.
 */
export function PlansPage() {
  const api = useApi();
  const plans = useQuery(queries.plans(api));
  // Only for the properties' pictures and colours: the plans say which properties are on them.
  const properties = useQuery(queries.properties(api));
  const [editing, setEditing] = useState<Plan | 'new' | null>(null);
  const [archiving, setArchiving] = useState<Plan | null>(null);

  const propertyList = properties.data?.items ?? [];
  const colors = propertyColors(propertyList);
  const looks = new Map<string, PlanPropertyLook>(
    propertyList.map((p, i) => [p.id, { url: p.coverPhoto?.thumbUrl ?? null, scene: i, color: colors.get(p.id) }]),
  );
  const { active, archived } = groupPlans(plans.data?.items ?? []);
  const cards = (items: Plan[]) =>
    items.map((p) => (
      <PlanCard
        key={p.id}
        plan={p}
        look={(id) => looks.get(id)}
        onEdit={() => setEditing(p)}
        onArchive={() => setArchiving(p)}
      />
    ));

  return (
    <>
      <PageHeader
        title="Plans"
        description="Management plans and the properties on each. A plan’s rate is locked once a property uses it."
        actions={
          <Button onClick={() => setEditing('new')}>
            <Plus aria-hidden className="size-4" /> New plan
          </Button>
        }
      />
      {plans.error ? (
        <LoadError what="plans" onRetry={() => void plans.refetch()} retrying={plans.isFetching} />
      ) : !plans.data ? (
        <div role="status" aria-label="Loading plans" className={GRID}>
          <Skeleton className="h-64 rounded-card" />
          <Skeleton className="h-64 rounded-card" />
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          {active.length === 0 ? (
            <p className="rounded-card border border-line-soft bg-surface px-6 py-8 text-center text-sm text-muted">
              No plans yet. Add one to set a property’s management fee.
            </p>
          ) : (
            <ul aria-label="Plans" className={GRID}>
              {cards(active)}
            </ul>
          )}
          {archived.length > 0 && (
            <section aria-labelledby="archived-plans" className="flex flex-col gap-3">
              <div>
                <h2
                  id="archived-plans"
                  className="font-display text-[1.375rem] leading-tight font-semibold tracking-[-0.01em] text-ink"
                >
                  Archived
                </h2>
                <p className="mt-1 text-[13px] text-muted">
                  Kept for the record. An archived plan can’t be chosen for a property.
                </p>
              </div>
              <ul aria-label="Archived plans" className={GRID}>
                {cards(archived)}
              </ul>
            </section>
          )}
        </div>
      )}
      {editing && (
        <PlanDialog
          key={editing === 'new' ? 'new' : editing.id}
          plan={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
      {archiving && <ArchiveDialog plan={archiving} onClose={() => setArchiving(null)} />}
    </>
  );
}

function ArchiveDialog({ plan, onClose }: { plan: Plan; onClose: () => void }) {
  const api = useApi();
  const qc = useQueryClient();
  const archive = useMutation({
    mutationFn: () => unwrap(api.POST('/v1/plans/{id}/archive', { params: { path: { id: plan.id } } })),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['plans'] });
      onClose();
    },
  });
  const count = plan.properties.length;
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Archive ${plan.name}?`}
      description={
        <>
          {count > 0 &&
            `${count === 1 ? '1 property is' : `${count} properties are`} on this plan and will stay on it until moved. `}
          An archived plan can’t be chosen for a property, and it can’t be brought back. Past statements don’t change.
        </>
      }
      confirmLabel="Archive plan"
      destructive
      pending={archive.isPending}
      error={archive.error}
      onConfirm={() => archive.mutate()}
    />
  );
}
