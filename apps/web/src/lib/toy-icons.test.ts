import { describe, expect, it } from 'vitest';
import { ExpenseCategory, RoomType } from '@truhost/shared';
import { CATEGORY_TOY_ICON, ROOM_TOY_ICON, TOY_ICON_FILES, toyIconSources, type ToyIconName } from './toy-icons';

describe('toy icons', () => {
  it('has a picture for every room type, each its own', () => {
    const names = RoomType.options.map((t) => ROOM_TOY_ICON[t]);
    expect(new Set(names).size).toBe(RoomType.options.length);
  });

  it('has a picture for every expense category but Cleaning and Other', () => {
    const missing = ExpenseCategory.options.filter((c) => !CATEGORY_TOY_ICON[c]);
    expect(missing).toEqual(['CLEANING', 'OTHER']);
  });

  it('finds the 1x, 2x and 3x file of every icon it names', () => {
    const details: ToyIconName[] = [
      'details/address',
      'details/layout',
      'details/check-in-out',
      'details/listings',
      'details/str-registration',
      'details/business-licence',
      'details/cleaning-fee',
      'details/cleaner-pay',
      'checklist/supply-alert-low',
      'checklist/supply-alert-out',
      'notices/monthly-statement',
      'settings/profile',
      'settings/security',
      'settings/notifications',
      'settings/preferences',
      'settings/password',
      'settings/phone',
      'settings/backup-codes',
      'settings/laptop',
      'settings/staff',
      'settings/property',
    ];
    const named = [...Object.values(ROOM_TOY_ICON), ...Object.values(CATEGORY_TOY_ICON), ...details];
    for (const name of named) {
      const { src, srcSet } = toyIconSources(name);
      expect(src).toBeTruthy();
      expect(srcSet).not.toContain('undefined');
    }
    // 54 icons (10 empty states, 13 rooms, 9 categories, 8 property details, 2 supply alerts, 1 status, 1 statement,
    // 10 settings), three sizes each.
    expect(TOY_ICON_FILES).toHaveLength(54 * 3);
  });
});
