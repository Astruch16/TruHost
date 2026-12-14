import type { ReactNode } from 'react';
import type { TeamRole } from '@truhost/shared';
import { Avatar } from '../ui/avatar';
import { Pill } from '../ui/pill';
import { Table, TableState, TBody, Td, Th, THead, Tr } from '../ui/table';
import { cx } from '../../lib/cx';
import { initials } from '../../lib/nav';
import { TEAM_ROLE_LABEL, TEAM_ROLE_TONE } from '../../lib/team';

/**
 * A table of people on the Team page: Name (photo, name, email), Role and Status columns with centred pills, then the
 * row's actions. Columns line up across rows, and the pills never wrap.
 */
export function TeamList({
  label,
  loading,
  error,
  empty,
  emptyMessage,
  children,
}: {
  label: string;
  loading: boolean;
  error: unknown;
  empty: boolean;
  emptyMessage: ReactNode;
  children: ReactNode;
}) {
  return (
    <Table aria-label={label}>
      <THead>
        <tr>
          <Th strong className="w-full">
            Name
          </Th>
          <Th strong align="center">
            Role
          </Th>
          <Th strong align="center">
            Status
          </Th>
          <Th align="right">
            <span className="sr-only">Actions</span>
          </Th>
        </tr>
      </THead>
      <TBody>
        <TableState columns={4} loading={loading} error={error} empty={empty} emptyMessage={emptyMessage} />
        {!loading && !error && children}
      </TBody>
    </Table>
  );
}

/**
 * One person: their photo (or initials) beside their name with the email beneath, a pill per role, their status pill
 * and any actions. The name is dimmed when they no longer have access (deactivated, or a revoked invite).
 */
export function TeamRow({
  firstName,
  lastName,
  email,
  avatarUrl,
  roles,
  status,
  note,
  inactive = false,
  actions,
}: {
  firstName: string;
  lastName: string;
  email: string;
  avatarUrl?: string | null;
  roles: TeamRole[];
  /** The status pill. */
  status: ReactNode;
  /** A small line under the email (e.g. "Email not sent"). */
  note?: ReactNode;
  inactive?: boolean;
  actions?: ReactNode;
}) {
  const name = `${firstName} ${lastName}`.trim() || email;
  return (
    <Tr interactive data-team-row>
      <Td>
        <div className={cx('flex min-w-48 items-center gap-3', inactive && 'opacity-60')}>
          <Avatar url={avatarUrl} initials={initials(firstName, lastName)} className="size-10 text-sm" />
          <div className="min-w-0 max-w-64">
            <p className="truncate font-semibold text-ink">{name}</p>
            <p className="truncate text-muted" title={email}>
              {email}
            </p>
            {note && <p className="text-xs text-muted">{note}</p>}
          </div>
        </div>
      </Td>
      <Td align="center" data-team-roles>
        <div className="flex items-center justify-center gap-1.5 whitespace-nowrap">
          {roles.length === 0 ? (
            <span className="text-muted">—</span>
          ) : (
            roles.map((role) => (
              <Pill key={role} tone={TEAM_ROLE_TONE[role]}>
                {TEAM_ROLE_LABEL[role]}
              </Pill>
            ))
          )}
        </div>
      </Td>
      <Td align="center" className="whitespace-nowrap" data-team-status>
        {status}
      </Td>
      <Td align="right">
        {/* As tall as a button, so rows with and without actions match. */}
        <div className="flex min-h-9 items-center justify-end gap-1.5 whitespace-nowrap">{actions}</div>
      </Td>
    </Tr>
  );
}
