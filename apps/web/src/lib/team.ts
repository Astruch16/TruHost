import type { TeamRole } from '@truhost/shared';
import type { PillTone } from './styles';

/** What someone is on the team, as a pill. Tones differ from the status pills' (sky, lavender, neutral). */
export const TEAM_ROLE_LABEL: Record<TeamRole, string> = { ADMIN: 'Admin', OWNER: 'Owner', CLEANER: 'Cleaner' };
export const TEAM_ROLE_TONE: Record<TeamRole, PillTone> = { ADMIN: 'dark', OWNER: 'blue', CLEANER: 'amber' };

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
