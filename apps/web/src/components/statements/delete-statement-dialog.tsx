import { useMutation, useQueryClient } from '@tanstack/react-query';
import { unwrap } from '@truhost/api-client';
import { useApi } from '../../lib/api-context';
import type { Statement } from '../../lib/api-types';
import { monthLabel } from '../../lib/months';
import { Button } from '../ui/button';
import { ConfirmDialog, Dialog } from '../ui/dialog';

/**
 * Deleting a draft statement, which puts the month back to "not started". A draft that holds adjustments can't be
 * deleted (adjustments are kept, voided or not), so the dialog explains. Finalized and released statements have no
 * Delete at all.
 */
export function DeleteStatementDialog({
  statement: s,
  open,
  onOpenChange,
  onDeleted,
}: {
  statement: Statement;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted: () => void;
}) {
  const api = useApi();
  const qc = useQueryClient();
  const remove = useMutation({
    mutationFn: () => unwrap(api.DELETE('/v1/statements/{id}', { params: { path: { id: s.id } } })),
    onSuccess: async () => {
      // The month's list only: this statement's own query is dropped by the caller once it has left the page.
      await qc.invalidateQueries({ queryKey: ['statements', 'month'] });
      onDeleted();
    },
  });
  const month = monthLabel(s.month);
  const held = s.adjustments.length;
  if (held > 0) {
    return (
      <Dialog
        open={open}
        onOpenChange={onOpenChange}
        size="sm"
        title="This Draft Can’t Be Deleted"
        footer={
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        }
      >
        <div className="flex flex-col gap-3 text-sm text-ink">
          <p>
            It has {held} {held === 1 ? 'adjustment' : 'adjustments'}. Adjustments are kept on record, voided or not, so
            the draft they are on stays.
          </p>
          <p className="text-muted">Void an adjustment that is wrong; it then no longer counts.</p>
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
      title={`Delete the ${month} Draft?`}
      description={`${s.property.name}’s statement for ${month} goes back to not started. Its bookings and expenses aren’t touched, and the draft can be started again.`}
      confirmLabel="Delete draft"
      destructive
      pending={remove.isPending}
      error={remove.error}
      onConfirm={() => remove.mutate()}
    />
  );
}
