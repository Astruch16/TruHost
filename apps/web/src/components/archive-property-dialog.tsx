import { useMutation, useQueryClient } from '@tanstack/react-query';
import { unwrap } from '@truhost/api-client';
import type { Property } from '@truhost/shared';
import { useApi } from '../lib/api-context';
import { ConfirmDialog } from './ui/dialog';

/** Archiving a property: asks first, then hides it from lists and the dashboard. Its history is kept. */
export function ArchivePropertyDialog({
  property,
  open,
  onOpenChange,
}: {
  property: Pick<Property, 'id' | 'name'>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const api = useApi();
  const qc = useQueryClient();
  const archive = useMutation({
    mutationFn: () => unwrap(api.POST('/v1/properties/{id}/archive', { params: { path: { id: property.id } } })),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['properties'] }),
        qc.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
      onOpenChange(false);
    },
  });
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) archive.reset();
        onOpenChange(next);
      }}
      title={`Archive ${property.name}?`}
      description="It will be hidden from lists. Owners keep access to its history."
      confirmLabel="Archive property"
      destructive
      pending={archive.isPending}
      error={archive.error}
      onConfirm={() => archive.mutate()}
    />
  );
}
