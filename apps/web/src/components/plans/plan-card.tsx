import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { unwrap } from '@truhost/api-client';
import { OWN_PROPERTY_PLAN_ID, type Plan } from '@truhost/shared';
import { Lock, Pencil, Trash2 } from 'lucide-react';
import { useApi } from '../../lib/api-context';
import { cx } from '../../lib/cx';
import { formatBps } from '../../lib/format';
import { formatArchivedOn } from '../../lib/plans';
import { ErrorAlert } from '../ui/alert';
import { Button } from '../ui/button';
import { Pill } from '../ui/pill';
import { PropertyPhoto } from '../ui/property-photo';
import { Switch } from '../ui/switch';

export interface PlanPropertyLook {
  url: string | null;
  scene: number;
  color: string | undefined;
}

/**
 * One plan: its name and what it's for, the rate, the properties on it now (each a link to the property), and a
 * switch that turns it off or on. A plan that is off (archived) can't be chosen for a property; properties already on
 * it stay on it. The built-in Own property plan is always on, so it has no switch, and no Delete either.
 */
export function PlanCard({
  plan,
  look,
  onEdit,
  onDelete,
}: {
  plan: Plan;
  /** A property's picture and colour, as on the Bookings list. */
  look: (propertyId: string) => PlanPropertyLook | undefined;
  onEdit: () => void;
  /** The built-in plan can't be deleted, so it has no Delete. */
  onDelete: () => void;
}) {
  const api = useApi();
  const qc = useQueryClient();
  const toggle = useMutation({
    mutationFn: (on: boolean) =>
      unwrap(
        api.POST(on ? '/v1/plans/{id}/unarchive' : '/v1/plans/{id}/archive', { params: { path: { id: plan.id } } }),
      ),
    // Pending until the list is back, so the switch never flickers to the old position.
    onSuccess: () => qc.invalidateQueries({ queryKey: ['plans'] }),
  });
  // The switch moves at once and settles on what the server says.
  const on = toggle.isPending ? toggle.variables : !plan.archivedAt;
  const builtIn = plan.id === OWN_PROPERTY_PLAN_ID;
  const count = plan.properties.length;
  return (
    <li
      aria-label={plan.name}
      className="flex animate-fade-in flex-col rounded-card border border-line-soft bg-surface p-5 @2xl/content:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <h2 className="min-w-0 font-display text-[1.375rem] leading-tight font-semibold tracking-[-0.01em] text-ink">
          {plan.name}
        </h2>
        {builtIn ? (
          <Pill tone="sky" className="shrink-0">
            Built in
          </Pill>
        ) : (
          <div className="flex shrink-0 items-center gap-2">
            <span aria-hidden className={cx('text-[13px] font-semibold', on ? 'text-ink' : 'text-muted')}>
              {on ? 'On' : 'Off'}
            </span>
            <Switch
              checked={on}
              onChange={(next) => !toggle.isPending && toggle.mutate(next)}
              aria-label={`${plan.name} available`}
            />
          </div>
        )}
      </div>
      {plan.description && <p className="mt-1 text-sm leading-relaxed text-muted">{plan.description}</p>}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <p className="flex items-baseline gap-2">
          <span
            className={cx(
              'figure text-[2.25rem] leading-none font-bold tracking-[-0.03em] transition-colors',
              on ? 'text-ink' : 'text-muted',
            )}
          >
            {formatBps(plan.managementFeeBps)}
          </span>
          <span className="text-sm text-muted">of monthly gross</span>
        </p>
        {plan.inUse && (
          <Pill tone="lavender">
            <Lock aria-hidden className="size-3" /> Rate locked
          </Pill>
        )}
      </div>

      <div className="mt-5 border-t border-line-soft pt-4">
        <h3 className="text-xs font-semibold tracking-[0.12em] text-muted uppercase">
          Properties <span className="figure ml-1 text-ink">{count}</span>
        </h3>
        {count === 0 ? (
          <p className="mt-2 text-sm text-muted">No properties on this plan.</p>
        ) : (
          // The padding leaves room for the pictures' rings.
          <ul className="mt-2.5 flex flex-wrap gap-x-5 gap-y-3 p-[3px]">
            {plan.properties.map((p) => {
              const picture = look(p.id);
              return (
                <li key={p.id} className="min-w-0">
                  <Link
                    to="/admin/properties/$propertyId"
                    params={{ propertyId: p.id }}
                    className="flex min-w-0 items-center gap-2.5 rounded-full text-sm font-semibold text-ink transition-colors hover:text-primary"
                  >
                    <PropertyPhoto
                      className="size-7"
                      url={picture?.url}
                      scene={picture?.scene ?? 0}
                      color={picture?.color}
                    />
                    <span className="truncate">{p.name}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Pinned to the foot, so the actions line up across a row of cards. */}
      <div className="mt-auto flex flex-col gap-3 pt-5">
        <ErrorAlert error={toggle.error} />
        <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2">
          {!on && (
            <p className="mr-auto text-[13px] leading-snug text-muted">
              {/* The date arrives with the refreshed list. */}
              Off{plan.archivedAt ? ` since ${formatArchivedOn(plan.archivedAt)}` : ''}: can’t be chosen for a property.
            </p>
          )}
          <Button variant="secondary" size="sm" onClick={onEdit} aria-label={`Edit ${plan.name}`}>
            <Pencil aria-hidden className="size-4" /> Edit
          </Button>
          {!builtIn && (
            <Button variant="danger" size="sm" onClick={onDelete} aria-label={`Delete ${plan.name}`}>
              <Trash2 aria-hidden className="size-4" /> Delete
            </Button>
          )}
        </div>
      </div>
    </li>
  );
}
