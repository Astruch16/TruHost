import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { CalendarStay } from '../../lib/calendar';
import { MonthCalendar } from './month-calendar';

const stay = (id: string, checkInDate: string, checkOutDate: string, nights: number, guestName: string) =>
  ({
    id,
    propertyId: 'p1',
    kind: 'GUEST',
    channel: 'AIRBNB',
    checkInDate,
    checkOutDate,
    nights,
    guestName,
  }) as CalendarStay;

describe('month calendar', () => {
  it('repeats a stay’s label at the start of each week it runs into, even for half a day', () => {
    // Weeks start on Sunday (the default).
    // Maya's Saturday Oct 3 → Sunday Oct 4 stay has half a day in each week: its label goes on the half day it runs
    // into (Sunday the 4th). Andrew's Sunday Oct 11 → Monday Oct 19 is labelled in both weeks.
    render(
      <MonthCalendar
        month="2026-10"
        stays={[
          stay('maya', '2026-10-03', '2026-10-04', 1, 'Maya'),
          stay('andrew', '2026-10-11', '2026-10-19', 8, 'Andrew'),
        ]}
        propertyNames={new Map([['p1', 'Cedar Cabin']])}
        today={null}
        showProperty={false}
      />,
    );
    const maya = screen.getAllByText('Maya · 1 Night');
    expect(maya).toHaveLength(1);
    expect(maya[0]!.closest('[data-stay]')).toHaveStyle({ left: 'calc(0% + 0px)' });
    expect(screen.getAllByText('Andrew · 8 Nights')).toHaveLength(2);
  });
});

describe('month calendar clean chips', () => {
  it('sit below the week’s bars, never over them, in the compact calendar', () => {
    // Two overlapping stays in one week, so two lanes of bars.
    render(
      <MonthCalendar
        month="2026-10"
        stays={[stay('a', '2026-10-19', '2026-10-21', 2, 'Leila'), stay('b', '2026-10-20', '2026-10-23', 3, 'Tessa')]}
        propertyNames={new Map([['p1', 'Petersburg Retreat']])}
        today={null}
        showProperty={false}
      />,
    );
    const chips = screen.getAllByText('Clean');
    expect(chips).toHaveLength(2); // Leila on the 21st, Tessa on the 23rd
    for (const text of chips) {
      const chip = text.closest('span')!;
      const lanes = chip.parentElement!.querySelector<HTMLElement>('[data-lanes]')!;
      // The lanes' space comes before the chip in the day, as tall as the bars (2 lanes of 22px bars, 4px apart).
      expect(lanes.compareDocumentPosition(chip) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(lanes.style.height).toBe(`${2 * (22 + 4)}px`);
    }
  });
});

describe('month calendar bar words', () => {
  it('say "Nights" in ink on every channel colour', () => {
    render(
      <MonthCalendar
        month="2026-10"
        stays={[
          stay('a', '2026-10-05', '2026-10-08', 3, 'Andrew'),
          { ...stay('b', '2026-10-13', '2026-10-14', 1, ''), channel: 'VRBO' } as CalendarStay,
        ]}
        propertyNames={new Map([['p1', 'Petersburg Retreat']])}
        today={null}
        showProperty={false}
      />,
    );
    for (const words of ['Andrew · 3 Nights', '1 Night']) {
      const label = screen.getByText(words);
      expect(label).toHaveClass('text-ink');
      expect(label).not.toHaveClass('text-muted');
    }
    expect(screen.queryByText(/nights?$/)).not.toBeInTheDocument();
  });
});

describe('month calendar hover cards', () => {
  // The card measures itself to sit above its bar (jsdom has no ResizeObserver).
  beforeEach(() =>
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    ),
  );
  afterEach(() => vi.unstubAllGlobals());

  const renderStays = (showProperty = false) =>
    render(
      <MonthCalendar
        month="2026-10"
        stays={[stay('a', '2026-10-11', '2026-10-19', 8, 'Andrew')]}
        propertyNames={new Map([['p1', 'Petersburg Retreat']])}
        today={null}
        showProperty={showProperty}
        onSelect={() => {}}
      />,
    );

  it('show who, how long, the channel and the days in and out after a short pause, instead of a browser tooltip', async () => {
    renderStays();
    const [bar] = screen.getAllByRole('button', { name: /^Andrew · 8 Nights/ });
    expect(bar).not.toHaveAttribute('title');
    await userEvent.hover(bar!);
    // Not at once: after the browser tooltip's usual pause.
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    const card = await screen.findByRole('tooltip');
    expect(card).toHaveTextContent('Andrew');
    expect(card).toHaveTextContent('8 Nights · Airbnb');
    expect(card).toHaveTextContent('Sun, Oct 11');
    expect(card).toHaveTextContent('Mon, Oct 19');
    expect(card).not.toHaveTextContent('Petersburg Retreat');
  });

  it('name the property on a calendar of several', async () => {
    renderStays(true);
    await userEvent.hover(screen.getAllByRole('button', { name: /Andrew · 8 Nights/ })[0]!);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Petersburg Retreat');
  });
});
