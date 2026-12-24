/**
 * Which page's outline to show while a page loads, from the address alone (before we know who's signed in, or have
 * any data): the loading screen and the route placeholder draw that page's own layout, so the real page lands on it
 * without anything moving. Anything unlisted gets the generic outline.
 */
export type PageSkeletonKind =
  | 'admin-dashboard'
  | 'admin-bookings'
  | 'admin-calendar'
  | 'admin-expenses'
  | 'admin-damage'
  | 'admin-plans'
  | 'admin-properties'
  | 'admin-property'
  | 'admin-statements'
  | 'admin-statement'
  | 'admin-supplies'
  | 'admin-team'
  | 'admin-time-off'
  | 'owner-home'
  | 'owner-calendar'
  | 'owner-care'
  | 'owner-damage'
  | 'owner-statements'
  | 'owner-statement'
  | 'properties'
  | 'property'
  | 'cleaner-schedule'
  | 'cleaner-clean'
  | 'cleaner-property'
  | 'cleaner-time-off'
  | 'account'
  | 'generic';

const ROUTES: [RegExp, PageSkeletonKind][] = [
  [/^\/admin$/, 'admin-dashboard'],
  [/^\/admin\/bookings$/, 'admin-bookings'],
  [/^\/admin\/calendar$/, 'admin-calendar'],
  [/^\/admin\/expenses$/, 'admin-expenses'],
  [/^\/admin\/damage$/, 'admin-damage'],
  [/^\/admin\/plans$/, 'admin-plans'],
  [/^\/admin\/properties$/, 'admin-properties'],
  [/^\/admin\/properties\/[^/]+$/, 'admin-property'],
  [/^\/admin\/statements$/, 'admin-statements'],
  [/^\/admin\/statements\/[^/]+$/, 'admin-statement'],
  [/^\/admin\/supplies$/, 'admin-supplies'],
  [/^\/admin\/team$/, 'admin-team'],
  [/^\/admin\/time-off$/, 'admin-time-off'],
  [/^\/owner$/, 'owner-home'],
  [/^\/owner\/calendar$/, 'owner-calendar'],
  [/^\/owner\/care$/, 'owner-care'],
  [/^\/owner\/damage$/, 'owner-damage'],
  [/^\/owner\/statements$/, 'owner-statements'],
  [/^\/owner\/statements\/[^/]+$/, 'owner-statement'],
  [/^\/properties$/, 'properties'],
  [/^\/properties\/[^/]+$/, 'property'],
  [/^\/cleaner$/, 'cleaner-schedule'],
  [/^\/cleaner\/cleans\/[^/]+$/, 'cleaner-clean'],
  [/^\/cleaner\/properties\/[^/]+$/, 'cleaner-property'],
  [/^\/cleaner\/time-off$/, 'cleaner-time-off'],
  [/^\/account(\/[^/]+)?$/, 'account'],
];

export function pageSkeletonKind(pathname: string): PageSkeletonKind {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return ROUTES.find(([pattern]) => pattern.test(path))?.[1] ?? 'generic';
}

/** The portal an address belongs to, for the loading screen's sidebar (how many menu items to sketch). */
export function portalOf(pathname: string): 'admin' | 'owner' | 'cleaner' | 'other' {
  if (pathname.startsWith('/admin')) return 'admin';
  if (pathname.startsWith('/owner')) return 'owner';
  if (pathname.startsWith('/cleaner')) return 'cleaner';
  return 'other';
}

/**
 * The sidebar to sketch while an address loads: its portal's name under the logo and how its menu is grouped (the
 * admin menu's sections are fixed; each group's count is its usual number of items), from lib/nav.ts.
 */
export function sidebarSketch(pathname: string): {
  portal: string | null;
  groups: { section: string | null; count: number }[];
} {
  switch (portalOf(pathname)) {
    case 'admin':
      return {
        portal: 'Admin Portal',
        groups: [
          { section: null, count: 2 },
          { section: 'Revenue', count: 4 },
          { section: 'Operations', count: 4 },
          { section: 'People', count: 1 },
          { section: null, count: 1 },
        ],
      };
    case 'owner':
      return { portal: 'Owner Portal', groups: [{ section: null, count: 6 }] };
    case 'cleaner':
      return { portal: 'Cleaner Portal', groups: [{ section: null, count: 4 }] };
    default:
      return { portal: null, groups: [{ section: null, count: 6 }] };
  }
}
