import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { unwrap } from '@truhost/api-client';
import type { Plan } from '@truhost/shared';
import { useApi } from '../../lib/api-context';
import { fieldErrors } from '../../lib/errors';
import { percentToBps } from '../../lib/format';
import { bpsToPercentInput } from '../../lib/plans';
import { ErrorAlert } from '../ui/alert';
import { Button } from '../ui/button';
import { Dialog } from '../ui/dialog';
import { Field } from '../ui/field';
import { Input, Textarea } from '../ui/input';

/**
 * Add a plan, or edit one. Once a property has used a plan its rate is locked (the API and the database both refuse
 * a change, so past statements stay reproducible): the fee is then shown but can't be edited, and isn't sent.
 */
export function PlanDialog({ plan, open = true, onClose }: { plan?: Plan; open?: boolean; onClose: () => void }) {
  const api = useApi();
  const qc = useQueryClient();
  const locked = Boolean(plan?.inUse);
  const [v, setV] = useState({
    name: plan?.name ?? '',
    percent: plan ? bpsToPercentInput(plan.managementFeeBps) : '',
    description: plan?.description ?? '',
  });
  const [percentError, setPercentError] = useState<string>();
  const set = (key: keyof typeof v) => (e: { target: { value: string } }) => setV({ ...v, [key]: e.target.value });

  const save = useMutation({
    mutationFn: (managementFeeBps: number | undefined) => {
      const details = { name: v.name, description: v.description.trim() || null };
      if (!plan) return unwrap(api.POST('/v1/plans', { body: { ...details, managementFeeBps: managementFeeBps! } }));
      return unwrap(
        api.PATCH('/v1/plans/{id}', {
          params: { path: { id: plan.id } },
          body: managementFeeBps === undefined ? details : { ...details, managementFeeBps },
        }),
      );
    },
    onSuccess: async () => {
      // A property's page shows its plan by name, so those are refreshed too.
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['plans'] }),
        plan ? qc.invalidateQueries({ queryKey: ['properties'] }) : undefined,
      ]);
      onClose();
    },
  });
  const errors = fieldErrors(save.error);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (locked) return save.mutate(undefined);
    const bps = percentToBps(v.percent);
    setPercentError(bps === null ? 'Enter a percentage like 22 or 12.5' : undefined);
    if (bps !== null) save.mutate(bps);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && !save.isPending && onClose()}
      title={plan ? 'Edit Plan' : 'New Plan'}
      description="A plan’s fee is a share of each month’s owner gross."
    >
      <form onSubmit={submit} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_9rem]">
        <Field label="Name" error={errors.name} required>
          <Input value={v.name} onChange={set('name')} placeholder="e.g. TruPlan" />
        </Field>
        <Field label="Fee (%)" error={percentError ?? errors.managementFeeBps} required={!locked}>
          <Input value={v.percent} onChange={set('percent')} inputMode="decimal" className="figure" disabled={locked} />
        </Field>
        {locked && (
          <p className="-mt-1 text-[13px] leading-relaxed text-muted sm:col-span-2">
            The rate is locked because a property has used this plan. To charge a different rate, add a new plan and
            move the property to it.
          </p>
        )}
        <Field label="Description" error={errors.description} className="sm:col-span-2">
          <Textarea value={v.description} onChange={set('description')} rows={2} placeholder="What the plan covers" />
        </Field>
        <div className="flex flex-col gap-3 sm:col-span-2">
          <ErrorAlert error={Object.keys(errors).length ? null : save.error} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={save.isPending} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={save.isPending}>
              {plan ? 'Save Changes' : 'Create Plan'}
            </Button>
          </div>
        </div>
      </form>
    </Dialog>
  );
}
