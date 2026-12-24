import { describe, expect, it } from 'vitest';
import tree from '../routeTree.gen.ts?raw';
import { pageSkeletonKind, portalOf, sidebarSketch } from './page-skeleton';

describe('pageSkeletonKind', () => {
  it.each([
    ['/admin', 'admin-dashboard'],
    ['/admin/', 'admin-dashboard'],
    ['/admin/bookings', 'admin-bookings'],
    ['/admin/properties', 'admin-properties'],
    ['/admin/properties/0193', 'admin-property'],
    ['/admin/statements/0193', 'admin-statement'],
    ['/owner', 'owner-home'],
    ['/owner/statements', 'owner-statements'],
    ['/owner/statements/0193', 'owner-statement'],
    ['/properties/0193', 'property'],
    ['/cleaner', 'cleaner-schedule'],
    ['/cleaner/cleans/0193', 'cleaner-clean'],
    ['/account/security', 'account'],
    ['/', 'generic'],
    ['/admin/unknown/deeper', 'generic'],
  ])('%s → %s', (path, kind) => {
    expect(pageSkeletonKind(path)).toBe(kind);
  });

  it('has an outline of its own for every portal page', () => {
    // Every page route under the signed-in layout, from the generated route tree; `$param`s become sample ids.
    const pages = [...new Set([...tree.matchAll(/'\/_app(\/[^']+)'/g)].map((m) => m[1]!))]
      .filter((id) => id !== '/' && !['/admin', '/owner', '/cleaner', '/account'].includes(id))
      .map((id) => id.replace(/\$[A-Za-z]+/g, 'x'));
    expect(pages.length).toBeGreaterThan(20);
    for (const path of pages) expect([path, pageSkeletonKind(path)]).not.toEqual([path, 'generic']);
  });
});

describe('sidebarSketch', () => {
  it('sketches each portal’s menu as it is grouped', () => {
    expect(portalOf('/admin/team')).toBe('admin');
    const admin = sidebarSketch('/admin/team');
    expect(admin.portal).toBe('Admin Portal');
    expect(admin.groups.map((g) => g.section)).toEqual([null, 'Revenue', 'Operations', 'People', null]);
    expect(sidebarSketch('/owner').groups).toEqual([{ section: null, count: 6 }]);
    expect(sidebarSketch('/cleaner/time-off').portal).toBe('Cleaner Portal');
    expect(sidebarSketch('/account').portal).toBeNull();
  });
});
