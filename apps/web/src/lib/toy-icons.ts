import type { ExpenseCategory, RoomType } from '@truhost/shared';

/**
 * TruHost's 3D "toy" icons (src/assets/icons/<folder>/<name>@1x|2x|3x.webp, next to the v3 line icon of the same
 * name): full-colour pictures on white, made by process_icons.py from the Flora set. They can't be tinted, so they're
 * for the friendly spots: empty states, room tiles and headers, expense category tiles, the supply areas' headings, the
 * property details tiles, the dashboard's lone property card, the facts under each Properties page card, the bell's supply and damage alerts, the Up Next steps of the admin Statements page, the dashboard's Needs Attention rows, the time fields (the clock), and Settings (its section menu and
 * the pictures beside each setting).
 * Everything else small, inline, tinted or on navy keeps the v3 line icons (lib/icon-files.ts).
 */
export type ToyIconName =
  | 'checklist/supply-alert-low'
  | 'checklist/supply-alert-out'
  | 'details/address'
  | 'details/business-licence'
  | 'details/check-in-out'
  | 'details/cleaner-pay'
  | 'details/cleaning-fee'
  | 'details/layout'
  | 'details/listings'
  | 'details/str-registration'
  | 'empty-states/all-clear'
  | 'empty-states/damage'
  | 'empty-states/no-bookings'
  | 'empty-states/no-clean-photos'
  | 'empty-states/no-expenses'
  | 'empty-states/no-receipts'
  | 'empty-states/no-supplies'
  | 'empty-states/nothing-coming-up'
  | 'empty-states/revenue'
  | 'empty-states/time-off'
  | 'expense-categories/furnishings'
  | 'expense-categories/insurance'
  | 'expense-categories/internet'
  | 'expense-categories/licensing-permits'
  | 'expense-categories/repairs-maintenance'
  | 'expense-categories/strata'
  | 'expense-categories/subscriptions'
  | 'expense-categories/supplies'
  | 'expense-categories/utilities'
  | 'notices/monthly-statement'
  | 'rooms/bathroom'
  | 'rooms/bedroom'
  | 'rooms/dining-room'
  | 'rooms/entry'
  | 'rooms/garage'
  | 'rooms/half-bath'
  | 'rooms/hot-tub'
  | 'rooms/kitchen'
  | 'rooms/laundry'
  | 'rooms/living-room'
  | 'rooms/office'
  | 'rooms/other-room'
  | 'rooms/patio-deck'
  | 'settings/backup-codes'
  | 'settings/laptop'
  | 'settings/notifications'
  | 'settings/password'
  | 'settings/phone'
  | 'settings/preferences'
  | 'settings/profile'
  | 'settings/property'
  | 'settings/security'
  | 'settings/staff'
  | 'status/clean';

const FILES = import.meta.glob<string>('../assets/icons/**/*@{1,2,3}x.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});

/** The icon's 1x URL and its 1x/2x/3x srcset. */
export function toyIconSources(name: ToyIconName): { src: string; srcSet: string } {
  const at = (scale: 1 | 2 | 3) => FILES[`../assets/icons/${name}@${scale}x.webp`];
  return { src: at(1)!, srcSet: `${at(1)} 1x, ${at(2)} 2x, ${at(3)} 3x` };
}

/** Every toy icon name that has its files (for the test that keeps the list and the folder in step). */
export const TOY_ICON_FILES = Object.keys(FILES);

/** Each room type's toy icon (the same pictures as the v3 room icons, in 3D). */
export const ROOM_TOY_ICON: Record<RoomType, ToyIconName> = {
  BEDROOM: 'rooms/bedroom',
  BATHROOM: 'rooms/bathroom',
  HALF_BATH: 'rooms/half-bath',
  KITCHEN: 'rooms/kitchen',
  LIVING: 'rooms/living-room',
  DINING: 'rooms/dining-room',
  LAUNDRY: 'rooms/laundry',
  ENTRY: 'rooms/entry',
  OFFICE: 'rooms/office',
  PATIO_DECK: 'rooms/patio-deck',
  HOT_TUB: 'rooms/hot-tub',
  GARAGE: 'rooms/garage',
  OTHER: 'rooms/other-room',
};

/** Each expense category's toy icon. Cleaning and Other have none in the set yet. */
export const CATEGORY_TOY_ICON: Partial<Record<ExpenseCategory, ToyIconName>> = {
  SUPPLIES: 'expense-categories/supplies',
  REPAIRS_MAINTENANCE: 'expense-categories/repairs-maintenance',
  FURNISHINGS: 'expense-categories/furnishings',
  UTILITIES: 'expense-categories/utilities',
  INTERNET: 'expense-categories/internet',
  SUBSCRIPTIONS: 'expense-categories/subscriptions',
  LICENSING_PERMITS: 'expense-categories/licensing-permits',
  INSURANCE: 'expense-categories/insurance',
  STRATA: 'expense-categories/strata',
};
