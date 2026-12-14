import { describe, expect, it } from 'vitest';
import { teamRoles } from './team-roles.js';

describe('teamRoles', () => {
  it.each([
    { staffRole: null, memberships: [], expected: [] },
    { staffRole: 'ADMIN' as const, memberships: [], expected: ['ADMIN'] },
    { staffRole: null, memberships: [{ role: 'CLEANER' as const }], expected: ['CLEANER'] },
    {
      staffRole: null,
      memberships: [{ role: 'CLEANER' as const }, { role: 'OWNER' as const }, { role: 'CLEANER' as const }],
      expected: ['OWNER', 'CLEANER'],
    },
    { staffRole: 'ADMIN' as const, memberships: [{ role: 'OWNER' as const }], expected: ['ADMIN', 'OWNER'] },
  ])('$staffRole + $memberships → $expected', ({ staffRole, memberships, expected }) => {
    expect(teamRoles(staffRole, memberships)).toEqual(expected);
  });
});
