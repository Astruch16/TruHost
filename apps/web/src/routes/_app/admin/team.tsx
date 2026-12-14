import { useState, type FormEvent } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { unwrap } from '@truhost/api-client';
import { Ban, Send, UserX } from 'lucide-react';
import { ErrorAlert } from '../../../components/ui/alert';
import { Confirmation } from '../../../components/ui/confirmation';
import { Button } from '../../../components/ui/button';
import { Card } from '../../../components/ui/card';
import { ConfirmDialog } from '../../../components/ui/dialog';
import { Field } from '../../../components/ui/field';
import { Input } from '../../../components/ui/input';
import { Select } from '../../../components/ui/select';
import { PageHeader } from '../../../components/ui/page-header';
import { Pill } from '../../../components/ui/pill';
import { TeamList, TeamRow } from '../../../components/team/team-list';
import { useApi } from '../../../lib/api-context';
import { fieldErrors } from '../../../lib/errors';
import { titleCase } from '../../../lib/format';
import { queries } from '../../../lib/queries';
import { countLabel, INVITE_STATUS_TONE, USER_STATUS_TONE } from '../../../lib/team';

export const Route = createFileRoute('/_app/admin/team')({
  component: Team,
});

/** Row actions are square icon buttons (named by aria-label, with a tooltip), so the table fits beside its twin. */
const ICON_BUTTON = 'w-9 justify-center px-0!';

type Role = 'ADMIN' | 'OWNER' | 'CLEANER';
type Pending = { kind: 'deactivate' | 'revoke'; id: string; label: string } | null;

function Team() {
  const api = useApi();
  const qc = useQueryClient();
  const me = useQuery(queries.me(api));
  const users = useQuery(queries.users(api));
  const invites = useQuery(queries.invites(api));
  const [pending, setPending] = useState<Pending>(null);
  const refresh = () =>
    Promise.all([qc.invalidateQueries({ queryKey: ['users'] }), qc.invalidateQueries({ queryKey: ['invites'] })]);

  const deactivate = useMutation({
    mutationFn: (id: string) => unwrap(api.POST('/v1/users/{id}/deactivate', { params: { path: { id } } })),
    onSuccess: async () => {
      await refresh();
      setPending(null);
    },
  });
  const revoke = useMutation({
    mutationFn: (id: string) => unwrap(api.POST('/v1/invites/{id}/revoke', { params: { path: { id } } })),
    onSuccess: async () => {
      await refresh();
      setPending(null);
    },
  });
  const resend = useMutation({
    mutationFn: (id: string) => unwrap(api.POST('/v1/invites/{id}/resend', { params: { path: { id } } })),
    onSuccess: refresh,
  });
  const action = pending?.kind === 'deactivate' ? deactivate : revoke;

  return (
    <>
      <PageHeader title="Team" description="Admins, owners and cleaners. TruHost is invite-only." />
      <div className="flex flex-col gap-6">
        <InviteForm onDone={refresh} />
        <div className="grid items-start gap-6 @[76rem]/content:grid-cols-2">
          <Card
            title="People"
            description={users.data ? countLabel(users.data.items.length, 'person', 'people') : undefined}
          >
            <TeamList
              label="People"
              loading={users.isPending}
              error={users.error}
              empty={users.data?.items.length === 0}
              emptyMessage="Nobody here yet."
            >
              {users.data?.items.map((u) => (
                <TeamRow
                  key={u.id}
                  firstName={u.firstName}
                  lastName={u.lastName}
                  email={u.email}
                  avatarUrl={u.avatar?.url}
                  roles={u.roles}
                  inactive={u.status === 'DEACTIVATED'}
                  status={<Pill tone={USER_STATUS_TONE[u.status] ?? 'neutral'}>{titleCase(u.status)}</Pill>}
                  actions={
                    u.status !== 'DEACTIVATED' &&
                    u.id !== me.data?.id && (
                      <Button
                        variant="danger-outline"
                        size="sm"
                        className={ICON_BUTTON}
                        title="Deactivate"
                        aria-label={`Deactivate ${u.firstName} ${u.lastName}`}
                        onClick={() =>
                          setPending({ kind: 'deactivate', id: u.id, label: `${u.firstName} ${u.lastName}` })
                        }
                      >
                        <UserX aria-hidden className="size-4" />
                      </Button>
                    )
                  }
                />
              ))}
            </TeamList>
          </Card>
          <Card
            title="Invites"
            description={invites.data ? countLabel(invites.data.items.length, 'invite', 'invites') : undefined}
          >
            <ErrorAlert error={resend.error} />
            <TeamList
              label="Invites"
              loading={invites.isPending}
              error={invites.error}
              empty={invites.data?.items.length === 0}
              emptyMessage="No invites sent yet."
            >
              {invites.data?.items.map((i) => (
                <TeamRow
                  key={i.id}
                  firstName={i.user.firstName}
                  lastName={i.user.lastName}
                  email={i.user.email}
                  roles={i.user.roles}
                  inactive={i.status === 'REVOKED'}
                  note={i.status === 'PENDING' && !i.emailSent ? 'Email not sent' : undefined}
                  status={<Pill tone={INVITE_STATUS_TONE[i.status] ?? 'neutral'}>{titleCase(i.status)}</Pill>}
                  actions={
                    i.status === 'PENDING' && (
                      <>
                        <Button
                          variant="secondary"
                          size="sm"
                          className={ICON_BUTTON}
                          title="Resend Invite"
                          aria-label={`Resend invite to ${i.user.email}`}
                          loading={resend.isPending && resend.variables === i.id}
                          onClick={() => resend.mutate(i.id)}
                        >
                          {!(resend.isPending && resend.variables === i.id) && <Send aria-hidden className="size-4" />}
                        </Button>
                        <Button
                          variant="danger-outline"
                          size="sm"
                          className={ICON_BUTTON}
                          title="Revoke Invite"
                          aria-label={`Revoke invite to ${i.user.email}`}
                          onClick={() => setPending({ kind: 'revoke', id: i.id, label: i.user.email })}
                        >
                          <Ban aria-hidden className="size-4" />
                        </Button>
                      </>
                    )
                  }
                />
              ))}
            </TeamList>
          </Card>
        </div>
      </div>
      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPending(null);
            action.reset();
          }
        }}
        title={pending?.kind === 'deactivate' ? `Deactivate ${pending.label}?` : 'Revoke This Invite?'}
        description={
          pending?.kind === 'deactivate'
            ? 'They are signed out everywhere and can no longer sign in. Their history is kept.'
            : `The invite link for ${pending?.label ?? 'this person'} stops working.`
        }
        confirmLabel={pending?.kind === 'deactivate' ? 'Deactivate' : 'Revoke Invite'}
        destructive
        pending={action.isPending}
        error={action.error}
        onConfirm={() => pending && action.mutate(pending.id)}
      />
    </>
  );
}

function InviteForm({ onDone }: { onDone: () => Promise<unknown> }) {
  const api = useApi();
  const properties = useQuery(queries.properties(api));
  const [form, setForm] = useState({ email: '', firstName: '', lastName: '', role: 'CLEANER' as Role, propertyId: '' });
  const invite = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/invites', {
          body: {
            email: form.email,
            firstName: form.firstName,
            lastName: form.lastName,
            staffRole: form.role === 'ADMIN' ? 'ADMIN' : null,
            memberships:
              form.role !== 'ADMIN' && form.propertyId ? [{ propertyId: form.propertyId, role: form.role }] : [],
          },
        }),
      ),
    onSuccess: async () => {
      setForm({ ...form, email: '', firstName: '', lastName: '' });
      await onDone();
    },
  });
  const errors = fieldErrors(invite.error);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    invite.mutate();
  };

  return (
    <Card title="Invite Someone" description="They’ll get an email with a link to create their account.">
      <form
        onSubmit={submit}
        noValidate
        className="grid max-w-5xl gap-4 @xl/content:grid-cols-2 @4xl/content:grid-cols-3"
      >
        <Field label="Email" error={errors.email} required>
          <Input
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            autoComplete="off"
          />
        </Field>
        <Field label="First Name" error={errors.firstName} required>
          <Input
            value={form.firstName}
            onChange={(e) => setForm({ ...form, firstName: e.target.value })}
            autoComplete="off"
          />
        </Field>
        <Field label="Last Name" error={errors.lastName} required>
          <Input
            value={form.lastName}
            onChange={(e) => setForm({ ...form, lastName: e.target.value })}
            autoComplete="off"
          />
        </Field>
        <Field label="Role">
          <Select
            value={form.role}
            onValueChange={(value) => setForm({ ...form, role: value as Role })}
            options={[
              { value: 'CLEANER', label: 'Cleaner' },
              { value: 'OWNER', label: 'Owner' },
              { value: 'ADMIN', label: 'Admin (TruHost staff)' },
            ]}
          />
        </Field>
        {form.role !== 'ADMIN' && (
          <Field label="Property" required>
            <Select
              value={form.propertyId}
              onValueChange={(value) => setForm({ ...form, propertyId: value })}
              placeholder="Choose a property"
              options={(properties.data?.items ?? []).map((p) => ({ value: p.id, label: p.name }))}
            />
          </Field>
        )}
        <div className="flex flex-col gap-3 @xl/content:col-span-2 @4xl/content:col-span-3">
          <ErrorAlert error={Object.keys(errors).length ? null : invite.error} />
          <div className="flex items-center gap-3">
            <Button type="submit" loading={invite.isPending}>
              <Send aria-hidden className="size-4" /> Send Invite
            </Button>
            {invite.isSuccess && (
              <Confirmation>
                {invite.data.emailSent
                  ? `Invite sent to ${invite.data.user.email}`
                  : `Invite created. Email isn’t set up here, so nothing was sent.`}
              </Confirmation>
            )}
          </div>
        </div>
      </form>
    </Card>
  );
}
