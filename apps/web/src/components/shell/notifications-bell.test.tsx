import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Notification, NotificationKind } from '@truhost/shared';
import { NotificationsBell } from './notifications-bell';

const note = (id: string, kind: NotificationKind, title: string): Notification => ({
  id,
  kind,
  title,
  body: null,
  property: null,
  entityType: 'SupplyItem',
  entityId: id,
  readAt: null,
  createdAt: '2026-10-13T09:00:00.000Z',
});

describe('NotificationsBell icons', () => {
  it('shows supply alerts and damage as 3D icons on tiles, and every other kind with its line icon', async () => {
    render(
      <NotificationsBell
        unread={5}
        items={[
          note('1', 'SUPPLY_LOW', 'Body wash is running low'),
          note('2', 'SUPPLY_OUT', 'Coffee pods has run out'),
          note('3', 'DAMAGE_REPORTED', 'Damage reported'),
          note('4', 'CLEAN_COMPLETED', 'Clean complete'),
          note('5', 'TIME_OFF_REQUESTED', 'Time off requested'),
        ]}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Notifications, 5 unread' }));
    const icon = (title: string) => screen.getByText(title).closest('button')!.querySelector('[data-kind-icon]')!;

    for (const [title, name] of [
      ['Body wash is running low', 'checklist/supply-alert-low'],
      ['Coffee pods has run out', 'checklist/supply-alert-out'],
      ['Damage reported', 'empty-states/damage'],
    ] as const) {
      const toy = icon(title).querySelector('[data-toy-icon]');
      expect(toy).toHaveAttribute('data-toy-icon', name);
      expect(toy).toHaveClass('toy-icon--tile');
      expect(toy?.querySelector('img')).toHaveAttribute('width', '32');
    }
    for (const title of ['Clean complete', 'Time off requested']) {
      expect(icon(title).querySelector('[data-toy-icon]')).toBeNull();
      expect(icon(title).querySelector('svg')).not.toBeNull();
    }
  });
});

describe('NotificationsBell property line', () => {
  it('shows the property first, and the rest of the line without it', async () => {
    render(
      <NotificationsBell
        unread={1}
        items={[
          {
            ...note('1', 'SUPPLY_LOW', 'Condiments is running low'),
            property: { id: 'p1', name: 'Cedar Cabin' },
            body: 'Cedar Cabin · 25% left (restocked at 25%)',
          },
        ]}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Notifications, 1 unread' }));
    const item = screen.getByText('Condiments is running low').closest('button')!;
    const lines = [...item.querySelectorAll('span.min-w-0.flex-1 > span')].map((s) => s.textContent);
    expect(lines.slice(0, 3)).toEqual(['Cedar Cabin', 'Condiments is running low', '25% left (restocked at 25%)']);
    // The name alone, in bold: not a pill, and no icon beside it.
    const property = item.querySelector('[data-property]')!;
    expect(property).toHaveTextContent('Cedar Cabin');
    expect(property).toHaveClass('font-bold');
    expect(property.className).not.toMatch(/rounded-full|bg-/);
    expect(property.querySelector('svg')).toBeNull();
  });
});
