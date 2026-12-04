import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { monthAgenda, type CalendarStay } from '../../lib/calendar';
import { MonthCalendar } from '../dashboard/month-calendar';
import { MonthAgenda } from './month-agenda';

const stay = (
  id: string,
  checkInDate: string,
  checkOutDate: string,
  guestName: string | null,
  kind: CalendarStay['kind'] = 'GUEST',
): CalendarStay => ({ id, propertyId: 'p1', kind, channel: 'AIRBNB', checkInDate, checkOutDate, nights: 2, guestName });

const NAMES = new Map([['p1', 'Petersburg Retreat']]);
const STAYS = [
  stay('a', '2026-10-10', '2026-10-12', 'Andrew'),
  stay('b', '2026-10-20', '2026-10-22', null, 'OWNER_STAY'),
];

describe('calendar bars', () => {
  it('say who is staying, and open the booking when clickable', async () => {
    const onSelect = vi.fn();
    render(
      <MonthCalendar
        month="2026-10"
        stays={STAYS}
        propertyNames={NAMES}
        today="2026-10-14"
        showProperty={false}
        onSelect={onSelect}
        roomy
      />,
    );
    // Oct 10 is a Saturday: the stay carries on into the next week, so it's two pieces, each opening it.
    const pieces = screen.getAllByRole('button', { name: /^Andrew · 2 nights, Airbnb, Oct 10 to Oct 12/ });
    expect(pieces).toHaveLength(2);
    await userEvent.click(pieces[1]!);
    expect(onSelect).toHaveBeenCalledWith('a');
    expect(screen.getByRole('button', { name: /^Owner stay/ })).toBeInTheDocument();
  });

  it('are plain (not buttons) without onSelect, as on the dashboard', () => {
    render(<MonthCalendar month="2026-10" stays={STAYS} propertyNames={NAMES} today={null} showProperty={false} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByText('Andrew · 2 nights')).toBeInTheDocument();
  });
});

describe('adding a booking from a day', () => {
  it('makes each day with a night free a button that adds a booking from it, and leaves booked days alone', async () => {
    const onAddBooking = vi.fn();
    render(
      <MonthCalendar
        month="2026-10"
        stays={STAYS}
        propertyNames={NAMES}
        today="2026-10-14"
        showProperty={false}
        propertyIds={['p1']}
        onAddBooking={onAddBooking}
        roomy
      />,
    );
    // Oct 10 and 11 are Andrew's nights: no button. Oct 12 he leaves that morning: free from the afternoon.
    expect(screen.queryByRole('button', { name: /^Add a booking from Saturday, October 10/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Add a booking from Sunday, October 11/ })).not.toBeInTheDocument();
    const turnover = screen.getByRole('button', {
      name: 'Add a booking from Monday, October 12, after a check-out that morning',
    });
    expect(turnover).toHaveTextContent('Check-in');
    await userEvent.click(screen.getByRole('button', { name: 'Add a booking from Thursday, October 1' }));
    expect(onAddBooking).toHaveBeenCalledWith('2026-10-01', ['p1']);
    await userEvent.click(turnover);
    expect(onAddBooking).toHaveBeenLastCalledWith('2026-10-12', ['p1']);
  });

  it('keeps a day open while any property is free that night', async () => {
    const onAddBooking = vi.fn();
    render(
      <MonthCalendar
        month="2026-10"
        stays={STAYS}
        propertyNames={new Map([...NAMES, ['p2', 'Cedar Cabin']])}
        today="2026-10-14"
        showProperty
        propertyIds={['p1', 'p2']}
        onAddBooking={onAddBooking}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Add a booking from Saturday, October 10' }));
    expect(onAddBooking).toHaveBeenCalledWith('2026-10-10', ['p2']);
  });

  it('has no day buttons without onAddBooking (owners)', () => {
    render(<MonthCalendar month="2026-10" stays={STAYS} propertyNames={NAMES} today={null} showProperty={false} />);
    expect(screen.queryByRole('button', { name: /^Add a booking/ })).not.toBeInTheDocument();
  });
});

describe('arrivals and departures', () => {
  it('lists each day’s check-outs and check-ins, marks today, and opens the booking', async () => {
    const onSelect = vi.fn();
    const stays = [...STAYS, stay('c', '2026-10-14', '2026-10-16', 'Leila')];
    render(
      <MonthAgenda
        month="2026-10"
        agenda={monthAgenda('2026-10', stays)}
        today="2026-10-14"
        propertyNames={NAMES}
        showProperty={false}
        onSelect={onSelect}
      />,
    );
    const days = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(days).toEqual([
      'Sat, Oct 10',
      'Mon, Oct 12',
      'Wed, Oct 14Today',
      'Fri, Oct 16',
      'Tue, Oct 20',
      'Thu, Oct 22',
    ]);
    const today = screen.getByText('Today').closest('li')!;
    await userEvent.click(within(today).getByRole('button', { name: 'Check-in Leila · 2 nights · Airbnb' }));
    expect(onSelect).toHaveBeenCalledWith('c');
  });

  it('marks each item with a dot in its channel colour, and says in (green) or out (blue)', () => {
    render(
      <MonthAgenda
        month="2026-10"
        agenda={monthAgenda('2026-10', STAYS)}
        today="2026-10-14"
        propertyNames={NAMES}
        showProperty={false}
      />,
    );
    const item = (day: string) => screen.getByText(day).closest('li')!;
    // Andrew's Airbnb stay: rose, as on the calendar, on the way in and on the way out.
    expect(item('Sat, Oct 10').querySelector('.bg-rose-tint.rounded-full.size-3\\.5')).not.toBeNull();
    expect(item('Mon, Oct 12').querySelector('.bg-rose-tint.rounded-full.size-3\\.5')).not.toBeNull();
    // An owner stay is lavender.
    expect(item('Tue, Oct 20').querySelector('.bg-lavender-tint.rounded-full')).not.toBeNull();
    expect(within(item('Sat, Oct 10')).getByText('Check-in')).toHaveClass('text-green-deep');
    expect(within(item('Mon, Oct 12')).getByText('Check-out and clean')).toHaveClass('text-primary');
  });

  it('leads each item with its property’s name, and narrows the list to one property', async () => {
    const names = new Map([
      ['p1', 'Petersburg Retreat'],
      ['p2', 'Cedar Cabin'],
    ]);
    const stays = [...STAYS, { ...stay('c', '2026-10-14', '2026-10-16', 'Leila'), propertyId: 'p2' }];
    render(
      <MonthAgenda
        month="2026-10"
        agenda={monthAgenda('2026-10', stays)}
        today="2026-10-14"
        propertyNames={names}
        showProperty
      />,
    );
    expect(screen.getAllByText('Petersburg Retreat', { selector: 'span.truncate' })).toHaveLength(4);
    expect(screen.getAllByText('Cedar Cabin', { selector: 'span.truncate' })).toHaveLength(2);
    // Bold, above what's happening.
    const name = screen.getAllByText('Cedar Cabin', { selector: 'span.truncate' })[0]!;
    expect(name).toHaveClass('font-bold');
    expect(name.nextElementSibling).toHaveTextContent('Check-in');

    const filter = screen.getByRole('combobox', { name: 'Show arrivals and departures for' });
    expect(filter).toHaveTextContent('All properties');
    await userEvent.click(filter);
    await userEvent.click(await screen.findByRole('option', { name: 'Cedar Cabin' }));
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Wed, Oct 14Today',
      'Fri, Oct 16',
    ]);
    expect(screen.queryByText('Petersburg Retreat', { selector: 'span.truncate' })).not.toBeInTheDocument();
  });

  it('has no property filter or names for a single property', () => {
    render(
      <MonthAgenda
        month="2026-10"
        agenda={monthAgenda('2026-10', STAYS)}
        today="2026-10-14"
        propertyNames={NAMES}
        showProperty={false}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Arrivals and Departures' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.queryByText('Petersburg Retreat')).not.toBeInTheDocument();
  });

  it('says so when nobody is coming or going', () => {
    render(<MonthAgenda month="2026-10" agenda={[]} today="2026-10-14" propertyNames={NAMES} showProperty={false} />);
    expect(screen.getByText('Nobody coming or going')).toBeInTheDocument();
  });
});
