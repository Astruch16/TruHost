import type { ToyIconName } from './toy-icons';

/** The Settings sections, in the order the nav lists them (and the way a switch between them slides). */
export const SETTINGS_SECTIONS = [
  { to: '/account', label: 'Profile', hint: 'Photo, name and contact', icon: 'settings/profile', exact: true },
  {
    to: '/account/security',
    label: 'Security',
    hint: 'Password, two-step, devices',
    icon: 'settings/security',
    exact: false,
  },
  {
    to: '/account/notifications',
    label: 'Notifications',
    hint: 'What we tell you about',
    icon: 'settings/notifications',
    exact: false,
  },
  {
    to: '/account/preferences',
    label: 'Preferences',
    hint: 'Guide, calendar and motion',
    icon: 'settings/preferences',
    exact: false,
  },
] as const satisfies readonly { to: string; label: string; hint: string; icon: ToyIconName; exact: boolean }[];
