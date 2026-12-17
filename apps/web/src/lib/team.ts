import type { TeamRole } from '@truhost/shared';
import type { PillTone } from './styles';

/** What someone is on the team, as a pill: Admin purple, Owner blue, Cleaner amber. */
export const TEAM_ROLE_LABEL: Record<TeamRole, string> = { ADMIN: 'Admin', OWNER: 'Owner', CLEANER: 'Cleaner' };
export const TEAM_ROLE_TONE: Record<TeamRole, PillTone> = { ADMIN: 'lavender', OWNER: 'blue', CLEANER: 'amber' };

/** The tone for someone's own role pill (the role `roleLabel` in lib/nav.ts names): the same colours as on Team. */
export function roleTone(me: { staffRole: string | null; memberships: { role: string }[] }): PillTone {
  if (me.staffRole === 'ADMIN') return TEAM_ROLE_TONE.ADMIN;
  if (me.memberships.some((m) => m.role === 'OWNER')) return TEAM_ROLE_TONE.OWNER;
  if (me.memberships.some((m) => m.role === 'CLEANER')) return TEAM_ROLE_TONE.CLEANER;
  return 'neutral';
}

export const USER_STATUS_TONE: Record<string, PillTone> = {
  ACTIVE: 'sky',
  INVITED: 'lavender',
  DEACTIVATED: 'neutral',
};
export const INVITE_STATUS_TONE: Record<string, PillTone> = {
  PENDING: 'lavender',
  ACCEPTED: 'sky',
  REVOKED: 'neutral',
};

/** "3 people", "1 person": the count beside a card's title. */
export function countLabel(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}
