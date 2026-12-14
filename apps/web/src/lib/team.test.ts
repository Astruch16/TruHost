import { describe, expect, it } from 'vitest';
import { countLabel, TEAM_ROLE_LABEL, TEAM_ROLE_TONE } from './team';

describe('team helpers', () => {
  it('labels roles in Title Case', () => {
    expect(Object.values(TEAM_ROLE_LABEL)).toEqual(['Admin', 'Owner', 'Cleaner']);
  });
  it('shows Admin in purple (white fill), Owner in blue and Cleaner in amber', () => {
    expect(TEAM_ROLE_TONE).toEqual({ ADMIN: 'lavender', OWNER: 'blue', CLEANER: 'amber' });
  });
  it.each([
    [0, '0 people'],
    [1, '1 person'],
    [4, '4 people'],
  ])('counts %i as %s', (n, label) => {
    expect(countLabel(n, 'person', 'people')).toBe(label);
  });
});
