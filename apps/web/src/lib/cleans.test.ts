import { describe, expect, it } from 'vitest';
import { cleanOccasion, freeFrom, readyBy, scheduleGroups } from './cleans';

const window = (from: string | null, until: { date: string; time: string } | null) => ({
  from: { date: '2026-11-20', time: from },
  until,
});

describe('cleans', () => {
  it('says what a clean follows', () => {
    expect(cleanOccasion({ kind: 'TURNOVER', stay: { kind: 'GUEST', checkInDate: '', checkOutDate: '' } })).toBe(
      'After a guest stay',
    );
    expect(cleanOccasion({ kind: 'TURNOVER', stay: { kind: 'OWNER_STAY', checkInDate: '', checkOutDate: '' } })).toBe(
      'After an owner stay',
    );
    expect(cleanOccasion({ kind: 'ADHOC', stay: null })).toBe('Extra clean');
  });

  it('words the window: free from check-out, ready by the next check-in', () => {
    expect(freeFrom({ window: window('11:00', null) })).toBe('Free from 11 AM');
    expect(freeFrom({ window: window(null, null) })).toBeNull();
    expect(
      readyBy({ scheduledDate: '2026-11-20', window: window('11:00', { date: '2026-11-20', time: '16:00' }) }),
    ).toBe('Ready by 4 PM');
    expect(
      readyBy({ scheduledDate: '2026-11-20', window: window('11:00', { date: '2026-11-21', time: '15:30' }) }),
    ).toBe('Ready by 3:30 PM Sat, Nov 21');
    expect(readyBy({ scheduledDate: '2026-11-20', window: window('11:00', null) })).toBe('No one arriving after');
  });

  it('groups a schedule into today, coming up and recently done', () => {
    const c = (id: string, scheduledDate: string, status: 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETE' | 'CANCELLED') => ({
      id,
      scheduledDate,
      status,
      completedAt: null,
    });
    const groups = scheduleGroups(
      [
        c('later', '2026-11-25', 'SCHEDULED'),
        c('today', '2026-11-20', 'SCHEDULED'),
        c('leftover', '2026-11-19', 'IN_PROGRESS'),
        c('cancelledToday', '2026-11-20', 'CANCELLED'),
        c('cancelledLater', '2026-11-22', 'CANCELLED'),
        c('done1', '2026-11-18', 'COMPLETE'),
        c('done2', '2026-11-19', 'COMPLETE'),
        c('missed', '2026-11-17', 'SCHEDULED'),
      ],
      '2026-11-20',
    );
    expect(groups.today.map((x) => x.id)).toEqual(['leftover', 'today']);
    expect(groups.upcoming.map((x) => x.id)).toEqual(['cancelledLater', 'later']);
    expect(groups.recent.map((x) => x.id)).toEqual(['done2', 'done1']);
  });
});

describe('schedule organising', () => {
  it('gives each property a lasting colour, in the order they were created', async () => {
    const { propertyColors, PROPERTY_COLORS } = await import('./cleans');
    // UUIDv7 ids sort in creation order: "0190…" was created before "0191…".
    const colors = propertyColors([{ id: '0191-b' }, { id: '0190-a' }, { id: '0191-b' }]);
    expect([...colors]).toEqual([
      ['0190-a', PROPERTY_COLORS[0]],
      ['0191-b', PROPERTY_COLORS[1]],
    ]);
  });

  it('gives a new property the next colour and leaves the others as they were', async () => {
    const { propertyColors } = await import('./cleans');
    const before = propertyColors([{ id: '0190-a' }, { id: '0191-b' }]);
    const after = propertyColors([{ id: '0190-a' }, { id: '0191-b' }, { id: '0192-c' }]);
    expect(after.get('0190-a')).toBe(before.get('0190-a'));
    expect(after.get('0191-b')).toBe(before.get('0191-b'));
    expect(new Set(after.values()).size).toBe(3);
  });

  it('never gives two properties the same colour, however many there are', async () => {
    const { propertyColor } = await import('./cleans');
    const colors = Array.from({ length: 500 }, (_, i) => propertyColor(i));
    expect(new Set(colors).size).toBe(500);
  });

  it('never hands out brown, orange or near-black', async () => {
    const { propertyColor, PROPERTY_COLORS } = await import('./cleans');
    // The palette: no dark colours (relative luminance well above black's).
    for (const hex of PROPERTY_COLORS) {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
      expect(0.2126 * r! + 0.7152 * g! + 0.0722 * b!).toBeGreaterThan(0.18);
    }
    // Generated ones: outside the orange-brown hues, and mid lightness.
    for (let i = PROPERTY_COLORS.length; i < PROPERTY_COLORS.length + 300; i++) {
      const [, hue, , lightness] = propertyColor(i)
        .match(/^hsl\(([\d.]+) (\d+)% (\d+)%\)$/)!
        .map(Number);
      expect(hue! < 15 || hue! >= 55).toBe(true);
      expect(lightness).toBeGreaterThanOrEqual(40);
    }
  });
});

describe('agenda and hero helpers', () => {
  it('splits a list by day in its order, and counts what’s ahead', async () => {
    const { byDay, scheduleCounts } = await import('./cleans');
    const p = (id: string) => ({ id, name: id, city: '' });
    const items = [
      { scheduledDate: '2026-10-22', status: 'SCHEDULED' as const, property: p('a') },
      { scheduledDate: '2026-10-22', status: 'SCHEDULED' as const, property: p('b') },
      { scheduledDate: '2026-10-26', status: 'SCHEDULED' as const, property: p('a') },
      { scheduledDate: '2026-11-25', status: 'SCHEDULED' as const, property: p('c') },
      { scheduledDate: '2026-10-23', status: 'CANCELLED' as const, property: p('d') },
    ];
    expect(byDay(items.slice(0, 3)).map((d) => [d.day, d.items.length])).toEqual([
      ['2026-10-22', 2],
      ['2026-10-26', 1],
    ]);
    // Tue Oct 20; weeks from Sunday: this week ends Sat Oct 24.
    expect(scheduleCounts(items, '2026-10-20', 0)).toEqual({ thisWeek: 2, next30: 3, properties: 3 });
  });

  it('counts a clean still under way from an earlier day, but not one done, missed or cancelled', async () => {
    const { scheduleCounts } = await import('./cleans');
    const p = (id: string) => ({ id, name: id, city: '' });
    const items = [
      // Started on Tuesday and not finished: still to do this week.
      { scheduledDate: '2026-10-27', status: 'IN_PROGRESS' as const, property: p('a') },
      // Done, never started (a missed day) and cancelled: nothing left to do.
      { scheduledDate: '2026-10-28', status: 'COMPLETE' as const, property: p('b') },
      { scheduledDate: '2026-10-29', status: 'SCHEDULED' as const, property: p('c') },
      { scheduledDate: '2026-10-31', status: 'CANCELLED' as const, property: p('d') },
      // Today, and later this month.
      { scheduledDate: '2026-10-31', status: 'SCHEDULED' as const, property: p('a') },
      { scheduledDate: '2026-11-04', status: 'SCHEDULED' as const, property: p('e') },
    ];
    // Sat Oct 31; weeks from Sunday: this week ends today.
    expect(scheduleCounts(items, '2026-10-31', 0)).toEqual({ thisWeek: 2, next30: 3, properties: 2 });
    // Weeks from Monday: this week runs to Sun Nov 1.
    expect(scheduleCounts(items, '2026-10-31', 1)).toEqual({ thisWeek: 2, next30: 3, properties: 2 });
  });
});

describe('calendar day marks', () => {
  it('falls back to a neutral grey for a property without a colour', async () => {
    const { propertyColorValue } = await import('./cleans');
    expect(propertyColorValue('#2B8BD0')).toBe('#2B8BD0');
    expect(propertyColorValue(undefined)).toBe('var(--color-line)');
  });

  it('rings a day in its colour with a faint fill of it, a slice each for several, and keeps today blue', async () => {
    const { dayMarkStyle } = await import('./cleans');
    const one = dayMarkStyle(['var(--color-sky-mid)']);
    expect(one.border).toBe('2px solid transparent');
    expect(one.background).toBe(
      'conic-gradient(color-mix(in srgb, var(--color-sky-mid) 16%, transparent) 0% 100%) padding-box, ' +
        'linear-gradient(var(--color-surface), var(--color-surface)) padding-box, ' +
        'conic-gradient(var(--color-sky-mid) 0% 100%) border-box',
    );
    const two = dayMarkStyle(['var(--color-sky-mid)', 'var(--color-blue-deep)']);
    expect(two.background).toContain(
      'conic-gradient(var(--color-sky-mid) 0% 50%, var(--color-blue-deep) 50% 100%) border-box',
    );
    expect(one.boxShadow).toBeUndefined();
    const today = dayMarkStyle(['var(--color-sky-mid)'], true);
    expect(today.boxShadow).toBe(
      'inset 0 0 0 1.5px var(--color-surface), 0 3px 8px -2px color-mix(in srgb, var(--color-primary) 65%, transparent)',
    );
    expect(today.background).toBe(
      'linear-gradient(color-mix(in srgb, var(--color-primary) 78%, white), var(--color-primary)) padding-box, ' +
        'conic-gradient(var(--color-sky-mid) 0% 100%) border-box',
    );
  });
});

describe('week board and rail helpers', () => {
  it('finds the week a day falls in, from the user’s first day of the week', async () => {
    const { weekOf } = await import('./cleans');
    expect(weekOf('2026-10-28', 0)).toEqual({
      start: '2026-10-25',
      days: ['2026-10-25', '2026-10-26', '2026-10-27', '2026-10-28', '2026-10-29', '2026-10-30', '2026-10-31'],
    });
    expect(weekOf('2026-10-25', 1).start).toBe('2026-10-19');
  });

  it('sums up each property ahead: its next clean and how many are coming', async () => {
    const { propertySummaries } = await import('./cleans');
    const a = { id: 'a', name: 'Cedar', city: '' };
    const b = { id: 'b', name: 'Seaside', city: '' };
    const c = (id: string, scheduledDate: string, property: typeof a, status = 'SCHEDULED' as const) => ({
      id,
      scheduledDate,
      status,
      property,
    });
    const rows = propertySummaries(
      [
        c('1', '2026-10-27', a),
        c('2', '2026-10-26', b),
        c('3', '2026-11-04', a),
        c('4', '2026-10-19', a), // past
        { ...c('5', '2026-10-30', b), status: 'CANCELLED' as const },
      ],
      '2026-10-20',
    );
    expect(rows.map((r) => [r.property.id, r.next.id, r.upcoming])).toEqual([
      ['b', '2', 1],
      ['a', '1', 2],
    ]);
  });
});
