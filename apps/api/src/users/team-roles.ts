import type { TeamRole } from '@truhost/shared';
import type { MembershipRole, StaffRole } from '../generated/prisma/enums.js';

/** Selects the active memberships `teamRoles` reads. */
export const ACTIVE_MEMBERSHIP_ROLES = { where: { revokedAt: null }, select: { role: true } } as const;

/** Admin first (staff), then Owner and Cleaner if any active membership has that role. No duplicates. */
export function teamRoles(staffRole: StaffRole | null, memberships: { role: MembershipRole }[]): TeamRole[] {
  const roles: TeamRole[] = staffRole ? ['ADMIN'] : [];
  for (const role of ['OWNER', 'CLEANER'] as const) {
    if (memberships.some((m) => m.role === role)) roles.push(role);
  }
  return roles;
}
