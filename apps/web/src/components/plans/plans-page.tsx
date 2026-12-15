import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { Plan } from '@truhost/shared';
import { Plus } from 'lucide-react';
import { useApi } from '../../lib/api-context';
import { useAdminPropertyLooks } from '../../lib/property-looks';

import { sortPlans } from '../../lib/plans';
import { queries } from '../../lib/queries';
import { LoadError } from '../ui/alert';
import { Button } from '../ui/button';
import { PageHeader } from '../ui/page-header';
import { Skeleton } from '../ui/skeleton';
import { DeletePlanDialog } from './delete-plan-dialog';
import { PlanCard, type PlanPropertyLook } from './plan-card';
import { PlanDialog } from './plan-dialog';
import { Lingering } from '../ui/lingering';

const GRID = 'grid grid-cols-1 gap-4 @3xl/content:grid-cols-2 @6xl/content:grid-cols-3';

/**
 * Admins: the management plans, a card each with its rate, the properties on it now and a switch that turns the plan
 * off (archived: it can't be chosen for a property) or back on. Plans are added and edited in a dialog.
 */
export function PlansPage() {
  const api = useApi();
  const plans = useQuery(queries.plans(api));
  // Only for the properties' pictures and colours: the plans say which properties are on them.
  const properties = useQuery(queries.properties(api));
  const [editing, setEditing] = useState<Plan | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Plan | null>(null);

  const propertyList = properties.data?.items ?? [];
  const propertyLooks = useAdminPropertyLooks(propertyList);
  const looks = new Map<string, PlanPropertyLook>(
    propertyList.map((p) => [
      p.id,
      { url: p.coverPhoto?.thumbUrl ?? null, scene: propertyLooks.rank(p.id), color: propertyLooks.colors.get(p.id) },
    ]),
  );
  const items = sortPlans(plans.data?.items ?? []);

  return (
    <>
      <PageHeader
        title="Plans"
        description="Management plans and the properties on each. Turn a plan off to stop offering it; its rate is locked once a property uses it."
        actions={
          <Button onClick={() => setEditing('new')}>
            <Plus aria-hidden className="size-4" /> New Plan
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
      ) : items.length === 0 ? (
        <p className="rounded-card border border-line-soft bg-surface px-6 py-8 text-center text-sm text-muted">
          No plans yet. Add one to set a property’s management fee.
        </p>
      ) : (
        <ul aria-label="Plans" className={GRID}>
          {items.map((p) => (
            <PlanCard
              key={p.id}
              plan={p}
              look={(id) => looks.get(id)}
              onEdit={() => setEditing(p)}
              onDelete={() => setDeleting(p)}
            />
          ))}
        </ul>
      )}
      <Lingering value={deleting}>
        {(plan, open) => (
          <DeletePlanDialog key={plan.id} plan={plan} open={open} onOpenChange={(o) => !o && setDeleting(null)} />
        )}
      </Lingering>
      <Lingering value={editing}>
        {(shown, open) => (
          <PlanDialog
            key={shown === 'new' ? 'new' : shown.id}
            plan={shown === 'new' ? undefined : shown}
            open={open}
            onClose={() => setEditing(null)}
          />
        )}
      </Lingering>
    </>
  );
}
