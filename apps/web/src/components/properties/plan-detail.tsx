import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { unwrap } from '@truhost/api-client';
import { ArrowLeftRight } from 'lucide-react';
import { useApi } from '../../lib/api-context';
import { formatBps } from '../../lib/format';
import { monthLabel, nextMonthKey } from '../../lib/months';
import { queries } from '../../lib/queries';
import { cx } from '../../lib/cx';
import { Detail } from '../property-details-card';
import { ErrorAlert } from '../ui/alert';
import { Button } from '../ui/button';
import { Field } from '../ui/field';
import { Lingering } from '../ui/lingering';
import { MonthPicker } from '../ui/month-picker';
import { Select } from '../ui/select';

/**
 * The property's management plan, as a tile in its Details card: the plan in force, its fee and since when, with its
 * earlier plans under History. "Change" opens a small form in the tile (plan and starting month; changes take effect
 * from the first of a month) and closes it again once assigned. The form glides open and shut (its height and a fade)
 * rather than snapping in and out, so the card grows and shrinks smoothly around it.
 */
export function PlanDetail({ propertyId }: { propertyId: string }) {
  const api = useApi();
  const qc = useQueryClient();
  const current = useQuery(queries.propertyPlan(api, propertyId));
  const plans = useQuery(queries.plans(api));
  const [changing, setChanging] = useState(false);
  const [planId, setPlanId] = useState('');
  const [month, setMonth] = useState(nextMonthKey);
  const assign = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/properties/{id}/plan', {
          params: { path: { id: propertyId } },
          body: { planId, effectiveFrom: `${month}-01` },
        }),
      ),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['properties', propertyId, 'plan'] });
      setChanging(false);
      setPlanId('');
    },
  });
  const now = current.data?.current;
  const history = current.data?.history ?? [];

  return (
    <Detail
      icon="notices/monthly-statement"
      label="Management plan"
      wide
      action={
        !changing && (
          // Icon only in a narrow card, so the plan's name keeps the room.
          <Button
            size="sm"
            variant="secondary"
            aria-label="Change plan"
            title="Change plan"
            onClick={() => setChanging(true)}
          >
            <ArrowLeftRight aria-hidden className="size-4" />
            <span className="hidden @md:inline">Change</span>
          </Button>
        )
      }
    >
      <ErrorAlert error={current.error} />
      {now ? (
        <>
          <span className="font-semibold">{now.plan.name}</span>
          <span className="figure"> · {formatBps(now.plan.managementFeeBps)} of gross</span>
          <span className="block text-muted">Since {monthLabel(now.effectiveFrom.slice(0, 7))}</span>
        </>
      ) : (
        current.data && <span className="text-muted">No plan assigned</span>
      )}
      {history.length > 1 && (
        <details className="mt-1.5">
          <summary className="w-fit cursor-pointer rounded-control-sm text-xs font-semibold text-muted hover:text-ink">
            History
          </summary>
          <ul className="figure mt-1.5 flex flex-col gap-1 text-xs text-muted">
            {history.map((h) => (
              <li key={h.id}>
                <span className="font-semibold text-ink">{h.plan.name}</span> ·{' '}
                {monthLabel(h.effectiveFrom.slice(0, 7))} →{' '}
                {h.effectiveTo ? monthLabel(h.effectiveTo.slice(0, 7)) : 'now'}
              </li>
            ))}
          </ul>
        </details>
      )}
      <Lingering value={changing}>
        {(_, open) => (
          // Grid rows 0fr → 1fr animates the form's height; @starting-style gives the opening glide a start.
          <div
            className={cx(
              'grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] starting:grid-rows-[0fr] starting:opacity-0',
              open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
            )}
          >
            {/* Inert while it closes, so a late click can't assign. */}
            <div className="min-h-0 overflow-hidden" inert={!open}>
              <form
                aria-label="Change plan"
                onSubmit={(e) => {
                  e.preventDefault();
                  assign.mutate();
                }}
                className="mt-3 flex flex-col gap-3 rounded-inner border border-line-soft bg-surface p-3"
              >
                <div className="grid gap-3 @md:grid-cols-[minmax(0,1fr)_auto]">
                  <Field label="Plan">
                    <Select
                      value={planId}
                      onValueChange={setPlanId}
                      required
                      placeholder="Choose a plan"
                      options={(plans.data?.items ?? [])
                        .filter((p) => !p.archivedAt)
                        .map((p) => ({ value: p.id, label: `${p.name} (${formatBps(p.managementFeeBps)})` }))}
                    />
                  </Field>
                  <Field label="Starting Month">
                    <MonthPicker value={month} onChange={setMonth} />
                  </Field>
                </div>
                <p className="text-xs text-muted">Changes take effect from the first of the month.</p>
                <ErrorAlert error={assign.error} />
                <div className="flex justify-end gap-2">
                  <Button
                    size="sm"
                    variant="quiet"
                    onClick={() => {
                      setChanging(false);
                      assign.reset();
                    }}
                  >
                    Cancel
                  </Button>
                  <Button size="sm" type="submit" loading={assign.isPending}>
                    Assign Plan
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}
      </Lingering>
    </Detail>
  );
}
