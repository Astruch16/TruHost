import { useMutation, useQueryClient } from '@tanstack/react-query';
import { unwrap } from '@truhost/api-client';
import type { Plan } from '@truhost/shared';
import { useApi } from '../../lib/api-context';
import { Button } from '../ui/button';
import { ConfirmDialog, Dialog } from '../ui/dialog';

/**
 * Deleting a plan. Only one no property was ever on can be deleted. A plan that has been assigned is part of those
 * properties' fee history, so the dialog explains and points at the switch that turns it off.
 */
export function DeletePlanDialog({
  plan,
  open,
  onOpenChange,
}: {
  plan: Plan;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const api = useApi();
  const qc = useQueryClient();
  const remove = useMutation({
    mutationFn: () => unwrap(api.DELETE('/v1/plans/{id}', { params: { path: { id: plan.id } } })),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['plans'] });
      onOpenChange(false);
    },
  });
  if (plan.inUse) {
    return (
      <Dialog
        open={open}
        onOpenChange={onOpenChange}
        size="sm"
        title={`${plan.name} Can’t Be Deleted`}
        footer={
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        }
      >
        <div className="flex flex-col gap-3 text-sm text-ink">
          <p>It has been assigned to a property, so it is part of that property’s fee history.</p>
          <p className="text-muted">
            {plan.archivedAt
              ? 'It’s already off: it can’t be chosen for a property.'
              : 'Turn it off instead, with the switch on its card: it can no longer be chosen, and properties on it stay on it.'}
          </p>
        </div>
      </Dialog>
    );
  }
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) remove.reset();
        onOpenChange(next);
      }}
      title={`Delete ${plan.name}?`}
      description="No property has been on this plan, so nothing depends on it. Deleting it can’t be undone."
      confirmLabel="Delete plan"
      destructive
      pending={remove.isPending}
      error={remove.error}
      onConfirm={() => remove.mutate()}
    />
  );
}
