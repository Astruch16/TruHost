import { Link } from '@tanstack/react-router';
import { OWN_PROPERTY_PLAN_ID, type Plan } from '@truhost/shared';
import { Archive, Lock, Pencil } from 'lucide-react';
import { cx } from '../../lib/cx';
import { formatBps } from '../../lib/format';
import { formatArchivedOn } from '../../lib/plans';
import { Button } from '../ui/button';
import { Pill } from '../ui/pill';
import { PropertyPhoto } from '../ui/property-photo';

export interface PlanPropertyLook {
  url: string | null;
  scene: number;
  color: string | undefined;
}

/**
 * One plan: its name and what it's for, the rate, the properties on it now (each a link to the property), and its
 * actions. An archived plan is shown for the record, with no actions. The built-in Own property plan can't be archived.
 */
export function PlanCard({
  plan,
  look,
  onEdit,
  onArchive,
}: {
  plan: Plan;
  /** A property's picture and colour, as on the Bookings list. */
  look: (propertyId: string) => PlanPropertyLook | undefined;
  onEdit: () => void;
  onArchive: () => void;
}) {
  const archived = Boolean(plan.archivedAt);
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
        {(archived || builtIn) && (
          <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
            {builtIn && <Pill tone="sky">Built in</Pill>}
            {archived && <Pill tone="neutral">Archived</Pill>}
          </div>
        )}
      </div>
      {plan.description && <p className="mt-1 text-sm leading-relaxed text-muted">{plan.description}</p>}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <p className="flex items-baseline gap-2">
          <span
            className={cx(
              'figure text-[2.25rem] leading-none font-bold tracking-[-0.03em]',
              archived ? 'text-muted' : 'text-ink',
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
      <div className="mt-auto flex flex-wrap items-center justify-end gap-2 pt-5">
        {archived ? (
          <p className="mr-auto text-[13px] text-muted">Archived {formatArchivedOn(plan.archivedAt!)}</p>
        ) : (
          <>
            {!builtIn && (
              <Button variant="quiet" size="sm" onClick={onArchive} aria-label={`Archive ${plan.name}`}>
                <Archive aria-hidden className="size-4" /> Archive
              </Button>
            )}
            <Button variant="secondary" size="sm" onClick={onEdit} aria-label={`Edit ${plan.name}`}>
              <Pencil aria-hidden className="size-4" /> Edit
            </Button>
          </>
        )}
      </div>
    </li>
  );
}
