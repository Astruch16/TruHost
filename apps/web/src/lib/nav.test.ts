import { describe, expect, it } from 'vitest';
import { portalLabel } from './nav';

describe('portalLabel', () => {
  it.each([
    ['an admin', { staffRole: 'ADMIN', memberships: [] }, 'Admin Portal'],
    ['an admin who also cleans', { staffRole: 'ADMIN', memberships: [{ role: 'CLEANER' }] }, 'Admin Portal'],
    ['an owner', { staffRole: null, memberships: [{ role: 'OWNER' }] }, 'Owner Portal'],
    [
      'an owner who also cleans',
      { staffRole: null, memberships: [{ role: 'CLEANER' }, { role: 'OWNER' }] },
      'Owner Portal',
    ],
    ['a cleaner', { staffRole: null, memberships: [{ role: 'CLEANER' }] }, 'Cleaner Portal'],
    ['someone with no role yet', { staffRole: null, memberships: [] }, null],
  ])('names the portal for %s', (_, me, expected) => {
    expect(portalLabel(me)).toBe(expected);
  });
});
