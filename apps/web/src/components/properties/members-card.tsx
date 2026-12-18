import { useId, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Membership } from '@truhost/shared';
import { unwrap } from '@truhost/api-client';
import { Plus, UserMinus } from 'lucide-react';
import { useApi } from '../../lib/api-context';
import { queries } from '../../lib/queries';
import { ErrorAlert } from '../ui/alert';
import { Avatar } from '../ui/avatar';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { ConfirmDialog } from '../ui/dialog';
import { Field } from '../ui/field';
import { Pill } from '../ui/pill';
import { Select } from '../ui/select';
import { Skeleton } from '../ui/skeleton';

/**
 * Who has access to a property, as two lists side by side: its owners and its cleaners, one row per person (initials,
 * name, email, Remove). The default cleaner is chosen under Cleaners and marked in its list. Giving someone access
 * sits in a panel below both lists.
 */
export function MembersCard({ propertyId, defaultCleanerId }: { propertyId: string; defaultCleanerId: string | null }) {
  const api = useApi();
  const qc = useQueryClient();
  const members = useQuery(queries.memberships(api, propertyId));
  const users = useQuery(queries.users(api));
  const [userId, setUserId] = useState('');
  const [role, setRole] = useState<'OWNER' | 'CLEANER'>('CLEANER');
  const [removing, setRemoving] = useState<{ id: string; label: string } | null>(null);
  const invalidate = () => qc.invalidateQueries({ queryKey: ['properties', propertyId, 'memberships'] });
  const add = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/properties/{id}/memberships', { params: { path: { id: propertyId } }, body: { userId, role } }),
      ),
    onSuccess: () => {
      setUserId('');
      return invalidate();
    },
  });
  const revoke = useMutation({
    mutationFn: (id: string) => unwrap(api.POST('/v1/memberships/{id}/revoke', { params: { path: { id } } })),
    onSuccess: async () => {
      await invalidate();
      setRemoving(null);
    },
  });
  const setDefault = useMutation({
    mutationFn: (cleanerId: string | null) =>
      unwrap(
        api.PATCH('/v1/properties/{id}', {
          params: { path: { id: propertyId } },
          body: { defaultCleanerId: cleanerId },
        }),
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['properties'] }),
  });
  const items = members.data?.items ?? [];
  const owners = items.filter((m) => m.role === 'OWNER');
  const cleaners = items.filter((m) => m.role === 'CLEANER');
  const remove = (m: Membership) =>
    setRemoving({ id: m.id, label: `${m.user.firstName}’s ${m.role.toLowerCase()} access` });

  return (
    <Card
      title="Owners and Cleaners"
      description="Owners see this property’s bookings and statements. Cleaners see their cleans and supplies."
    >
      <div className="flex flex-col gap-5">
        <ErrorAlert error={members.error} />
        <div className="grid gap-4 @3xl/content:grid-cols-2">
          <PeopleGroup title="Owners" count={owners.length} loading={members.isPending}>
            {owners.length === 0 ? (
              <EmptyLine>No owners yet.</EmptyLine>
            ) : (
              owners.map((m) => <PersonRow key={m.id} member={m} onRemove={() => remove(m)} />)
            )}
          </PeopleGroup>
          <PeopleGroup title="Cleaners" count={cleaners.length} loading={members.isPending}>
            {cleaners.length === 0 ? (
              <EmptyLine>No cleaners yet.</EmptyLine>
            ) : (
              cleaners.map((m) => (
                <PersonRow
                  key={m.id}
                  member={m}
                  isDefault={m.user.id === defaultCleanerId}
                  onRemove={() => remove(m)}
                />
              ))
            )}
            <div className="mt-1 border-t border-line-soft pt-3">
              <Field
                label="Default Cleaner"
                hint={
                  cleaners.length
                    ? 'New cleans go to them. You can change it for any single clean.'
                    : 'Add a cleaner first.'
                }
              >
                <Select
                  value={defaultCleanerId ?? ''}
                  disabled={cleaners.length === 0 || setDefault.isPending}
                  onValueChange={(value) => setDefault.mutate(value || null)}
                  options={[
                    { value: '', label: 'No default' },
                    ...cleaners.map((m) => ({ value: m.user.id, label: `${m.user.firstName} ${m.user.lastName}` })),
                  ]}
                />
              </Field>
              <ErrorAlert error={setDefault.error} />
            </div>
          </PeopleGroup>
        </div>
        <form
          aria-label="Give someone access"
          onSubmit={(e) => {
            e.preventDefault();
            add.mutate();
          }}
          className="flex flex-col gap-3 rounded-inner border border-primary bg-surface p-4"
        >
          <h3 className="text-sm font-bold text-ink">Give Someone Access</h3>
          <div className="grid gap-3 @xl/content:grid-cols-[minmax(0,1fr)_12rem_auto] @xl/content:items-end">
            <Field label="Person">
              <Select
                value={userId}
                onValueChange={setUserId}
                required
                placeholder="Choose a person"
                options={(users.data?.items ?? [])
                  .filter((u) => u.status !== 'DEACTIVATED')
                  .map((u) => ({ value: u.id, label: `${u.firstName} ${u.lastName} (${u.email})` }))}
              />
            </Field>
            <Field label="Role">
              <Select
                value={role}
                onValueChange={(value) => setRole(value as typeof role)}
                options={[
                  { value: 'CLEANER', label: 'Cleaner' },
                  { value: 'OWNER', label: 'Owner' },
                ]}
              />
            </Field>
            <Button type="submit" loading={add.isPending}>
              <Plus aria-hidden className="size-4" /> Add
            </Button>
          </div>
          <p className="text-xs text-muted">Only people already on the team are listed. Invite new people from Team.</p>
          <ErrorAlert error={add.error} />
        </form>
      </div>
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title="Remove Access?"
        description={`This removes ${removing?.label ?? 'their access'} immediately. Their history is kept. If they are the default cleaner, the default is cleared.`}
        confirmLabel="Remove Access"
        destructive
        pending={revoke.isPending}
        error={revoke.error}
        onConfirm={() => removing && revoke.mutate(removing.id)}
      />
    </Card>
  );
}

/** One titled list (Owners or Cleaners) with its head count. */
function PeopleGroup({
  title,
  count,
  loading,
  children,
}: {
  title: string;
  count: number;
  loading: boolean;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2 rounded-inner bg-surface p-4 shadow-card-inner">
      <h3 className="flex items-center gap-2 text-[0.8125rem] font-bold tracking-[0.08em] text-ink/75 uppercase">
        <span id={id}>{title}</span>
        {!loading && (
          <span className="figure rounded-full bg-ground px-2 py-0.5 text-xs tracking-normal text-muted">{count}</span>
        )}
      </h3>
      {loading ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
        </div>
      ) : (
        <ul className="flex flex-col gap-1">{children}</ul>
      )}
    </section>
  );
}

function PersonRow({ member, isDefault, onRemove }: { member: Membership; isDefault?: boolean; onRemove: () => void }) {
  const { firstName, lastName, email } = member.user;
  return (
    <li className="-mx-2 flex items-center gap-3 rounded-control px-2 py-2 hover:bg-ground">
      <Avatar
        url={null}
        initials={`${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase()}
        className="size-10 text-sm"
      />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-ink">
          {firstName} {lastName}
          {isDefault && <Pill tone="lavender">Default</Pill>}
        </p>
        <p className="truncate text-sm text-muted">{email}</p>
      </div>
      <Button
        variant="danger-outline"
        size="sm"
        aria-label={`Remove ${firstName} ${lastName}`}
        title="Remove access"
        onClick={onRemove}
      >
        <UserMinus aria-hidden className="size-4" />
        <span className="hidden @xl/content:inline">Remove</span>
      </Button>
    </li>
  );
}

function EmptyLine({ children }: { children: ReactNode }) {
  return <li className="py-2 text-sm text-muted">{children}</li>;
}
