import type { ReactNode } from 'react';
import type { TeamRole } from '@truhost/shared';
import { ErrorAlert } from '../ui/alert';
import { Avatar } from '../ui/avatar';
import { Pill } from '../ui/pill';
import { Skeleton } from '../ui/skeleton';
import { cx } from '../../lib/cx';
import { initials } from '../../lib/nav';
import { TEAM_ROLE_LABEL, TEAM_ROLE_TONE } from '../../lib/team';

/** A list of people on the Team page, with its loading, error and empty states. */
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
  if (loading) {
    return (
      <div role="status" aria-label="Loading" className="flex flex-col gap-3">
        {[0, 1, 2].map((i) => (
          <div key={i} aria-hidden className="flex items-center gap-3">
            <Skeleton className="size-11 rounded-full" />
            <div className="flex flex-1 flex-col gap-1.5">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-3.5 w-1/2" />
            </div>
          </div>
        ))}
      </div>
    );
  }
  if (error) return <ErrorAlert error={error} />;
  if (empty) return <p className="py-8 text-center text-muted">{emptyMessage}</p>;
  // One grid for the whole list (each row a subgrid), so the pills and the actions line up from row to row. Narrow:
  // the pills drop under the name.
  return (
    <div className="@container/team">
      <ul
        aria-label={label}
        className="-my-3 grid grid-cols-[minmax(0,1fr)_auto] divide-y divide-line-soft @lg/team:grid-cols-[minmax(0,1fr)_auto_auto]"
      >
        {children}
      </ul>
    </div>
  );
}

/**
 * One person: their photo (or initials), name with their email beneath, then pills for their roles and status, and
 * any actions. Dimmed when they no longer have access (deactivated, or a revoked invite).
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
  /** A small line under the email (e.g. "Email Not Sent"). */
  note?: ReactNode;
  inactive?: boolean;
  actions?: ReactNode;
}) {
  const name = `${firstName} ${lastName}`.trim() || email;
  return (
    <li data-team-row className="col-span-full grid grid-cols-subgrid items-center gap-x-4 gap-y-2 py-3">
      <div className={cx('col-start-1 row-start-1 flex min-w-0 items-center gap-3', inactive && 'opacity-60')}>
        <Avatar url={avatarUrl} initials={initials(firstName, lastName)} className="size-11 text-sm" />
        <div className="min-w-0">
          <p className="truncate font-semibold text-ink">{name}</p>
          <p className="truncate text-sm text-muted">{email}</p>
          {note && <p className="text-xs text-muted">{note}</p>}
        </div>
      </div>
      <div className="col-span-full row-start-2 flex flex-wrap items-center gap-1.5 pl-14 @lg/team:col-span-1 @lg/team:col-start-2 @lg/team:row-start-1 @lg/team:justify-end @lg/team:pl-0">
        {roles.map((role) => (
          <Pill key={role} tone={TEAM_ROLE_TONE[role]}>
            {TEAM_ROLE_LABEL[role]}
          </Pill>
        ))}
        {status}
      </div>
      {/* As tall as a button, so rows with and without actions line up. */}
      <div className="col-start-2 row-start-1 flex min-h-9 items-center justify-end gap-1 @lg/team:col-start-3">
        {actions}
      </div>
    </li>
  );
}
