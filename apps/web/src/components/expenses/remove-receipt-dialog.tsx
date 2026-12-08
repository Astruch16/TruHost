import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { unwrap } from '@truhost/api-client';
import type { Expense } from '@truhost/shared';
import { useApi } from '../../lib/api-context';
import { ErrorAlert } from '../ui/alert';
import { Button } from '../ui/button';
import { Dialog } from '../ui/dialog';
import { Field } from '../ui/field';
import { Input } from '../ui/input';

/**
 * Taking a receipt off an expense (one attached by mistake, or the wrong file). Like an expense, a receipt is a
 * financial document: it is voided with a reason and kept on record, and no longer counts as the expense's receipt.
 */
export function RemoveReceiptDialog({
  expense,
  receipt,
  onClose,
}: {
  expense: Expense;
  receipt: Expense['receipts'][number];
  onClose: () => void;
}) {
  const api = useApi();
  const qc = useQueryClient();
  const [reason, setReason] = useState('');
  const remove = useMutation({
    mutationFn: () =>
      unwrap(api.POST('/v1/receipts/{id}/void', { params: { path: { id: receipt.id } }, body: { reason } })),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['expenses'] });
      onClose();
    },
  });
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && !remove.isPending && onClose()}
      title="Remove This Receipt?"
      description={`${receipt.filename ?? 'The receipt'} on ${expense.description}. It stays on record, marked void, and no longer counts as this expense’s receipt.`}
      size="sm"
      footer={
        <>
          <Button variant="secondary" disabled={remove.isPending} onClick={onClose}>
            Keep receipt
          </Button>
          <Button
            variant="danger-solid"
            loading={remove.isPending}
            disabled={!reason.trim()}
            onClick={() => remove.mutate()}
          >
            Remove receipt
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <Field label="Reason" hint="Required, e.g. “Wrong file”." required>
          <Input value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
        </Field>
        <ErrorAlert error={remove.error} />
      </div>
    </Dialog>
  );
}
