import type { LucideIcon } from 'lucide-react';
import {
  Building2,
  CalendarCheck,
  CalendarDays,
  CalendarOff,
  Camera,
  FileText,
  CalendarRange,
  Home,
  LayoutDashboard,
  Package,
  ReceiptText,
  ScrollText,
  Settings,
  Shield,
  TriangleAlert,
  Users,
} from 'lucide-react';
import type { LinkProps } from '@tanstack/react-router';

export interface NavItem {
  to: NonNullable<LinkProps['to']>;
  label: string;
  icon: LucideIcon;
  /** Count shown as a badge (e.g. items needing attention). */
  badge?: number;
  exact?: boolean;
  /** Also on the owner's bottom tab bar (phones). */
  tab?: boolean;
  /** The small label the sidebar groups it under ("Revenue"); items without one sit above the groups, or after. */
  section?: 'Revenue' | 'Operations' | 'People';
}

/** Owners (not staff) get the owner portal: its own pages, in the same shell. */
export const usesOwnerPortal = (me: { staffRole: string | null; memberships: { role: string }[] }) =>
  me.staffRole !== 'ADMIN' && me.memberships.some((m) => m.role === 'OWNER');

/**
 * Sidebar items for the signed-in user. Role-aware for convenience only; the API enforces access.
 * The owner dashboard sections from the mockup (Calendar, Cleans, …) are added as their phases land. Owners and
 * cleaners find supplies on each property's page.
 */
export function navItems(me: { staffRole: string | null; memberships: { role: string }[] }): NavItem[] {
  const items: NavItem[] = [];
  if (usesOwnerPortal(me)) {
    items.push(
      { to: '/owner', label: 'Home', icon: Home, exact: true, tab: true },
      { to: '/owner/calendar', label: 'Calendar', icon: CalendarRange, tab: true },
      { to: '/owner/statements', label: 'Statements', icon: FileText, tab: true },
      { to: '/owner/damage', label: 'Damage', icon: TriangleAlert, tab: true },
      { to: '/owner/care', label: 'Care', icon: Camera, tab: true },
    );
    // Someone who also cleans a property keeps their cleaning schedule.
    if (me.memberships.some((m) => m.role === 'CLEANER')) {
      items.push(
        { to: '/cleaner', label: 'Cleaning', icon: CalendarCheck, exact: true },
        { to: '/cleaner/time-off', label: 'Time Off', icon: CalendarOff },
      );
    }
    items.push({ to: '/account', label: 'Settings', icon: Settings });
    return items;
  }
  if (me.staffRole === 'ADMIN') items.push({ to: '/admin', label: 'Dashboard', icon: LayoutDashboard, exact: true });
  // Cleaners: their schedule first (it's their home page).
  if (me.memberships.some((m) => m.role === 'CLEANER')) {
    items.push(
      { to: '/cleaner', label: 'Schedule', icon: CalendarCheck, exact: true },
      { to: '/cleaner/time-off', label: 'Time Off', icon: CalendarOff },
    );
  }
  if (me.memberships.length > 0) items.push({ to: '/properties', label: 'My Properties', icon: Home });
  if (me.staffRole === 'ADMIN') {
    items.push(
      { to: '/admin/calendar', label: 'Calendar', icon: CalendarRange },
      { to: '/admin/bookings', label: 'Bookings', icon: CalendarDays, section: 'Revenue' },
      { to: '/admin/expenses', label: 'Expenses', icon: ReceiptText, section: 'Revenue' },
      { to: '/admin/statements', label: 'Statements', icon: ScrollText, section: 'Revenue' },
      { to: '/admin/plans', label: 'Plans', icon: Shield, section: 'Revenue' },
      { to: '/admin/properties', label: 'Properties', icon: Building2, section: 'Operations' },
      { to: '/admin/supplies', label: 'Supplies', icon: Package, section: 'Operations' },
      { to: '/admin/damage', label: 'Damage', icon: TriangleAlert, section: 'Operations' },
      { to: '/admin/time-off', label: 'Time Off', icon: CalendarOff, section: 'Operations' },
      { to: '/admin/team', label: 'Team', icon: Users, section: 'People' },
    );
  }
  items.push({ to: '/account', label: 'Settings', icon: Settings });
  return items;
}

export function initials(first: string, last: string): string {
  return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase() || '?';
}

export function roleLabel(me: { staffRole: string | null; memberships: { role: string }[] }): string {
  if (me.staffRole === 'ADMIN') return 'Admin';
  if (me.memberships.some((m) => m.role === 'OWNER')) return 'Owner';
  if (me.memberships.some((m) => m.role === 'CLEANER')) return 'Cleaner';
  return 'Member';
}

/**
 * The portal this person is in, shown under the sidebar logo: admins are in the Admin Portal, owners (even ones who
 * also clean) in the Owner Portal, and cleaners in the Cleaner Portal. Null for someone with no role yet.
 */
export function portalLabel(me: {
  staffRole: string | null;
  memberships: { role: string }[];
}): 'Admin Portal' | 'Owner Portal' | 'Cleaner Portal' | null {
  if (me.staffRole === 'ADMIN') return 'Admin Portal';
  if (usesOwnerPortal(me)) return 'Owner Portal';
  if (me.memberships.some((m) => m.role === 'CLEANER')) return 'Cleaner Portal';
  return null;
}

/** Nav items in runs that share a section (in order), for the sidebar's labelled groups. */
export function navGroups(items: readonly NavItem[]): { section: NavItem['section']; items: NavItem[] }[] {
  const groups: { section: NavItem['section']; items: NavItem[] }[] = [];
  for (const item of items) {
    const last = groups.at(-1);
    if (last && last.section === item.section) last.items.push(item);
    else groups.push({ section: item.section, items: [item] });
  }
  return groups;
}

/**
 * The nav item for a page (its `to`), for the sidebar's sliding highlight: the longest item path that is the page or
 * a parent of it (exact items only the page itself), so /admin/bookings picks Bookings over the Dashboard at /admin.
 * Null when the page isn't in the nav (e.g. a page reached from the profile menu).
 */
export function activeNavPath(items: readonly Pick<NavItem, 'to' | 'exact'>[], pathname: string): string | null {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  let best: string | null = null;
  for (const { to, exact } of items) {
    const target = String(to);
    const hit = path === target || (!exact && path.startsWith(`${target === '/' ? '' : target}/`));
    if (hit && (best === null || target.length > best.length)) best = target;
  }
  return best;
}
