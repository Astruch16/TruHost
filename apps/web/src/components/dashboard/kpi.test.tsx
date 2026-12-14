import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { formatCentsShort, splitCents } from '../../lib/money';
import { KpiCard, KpiMoney, KpiOf } from './kpi-card';
import { DayMarks, NightlyRange, NightsStrip, ShareBar, StaysBar } from './kpi-charts';

const stay = (propertyId: string, checkInDate: string, checkOutDate: string, grossCents: number) => ({
  propertyId,
  checkInDate,
  checkOutDate,
  grossCents,
});
/** Each segment's hover tip, its lines joined with " | ". */
const tips = (container: HTMLElement) =>
  [...container.querySelectorAll('[data-tip]')].map((t) => [...t.children].map((line) => line.textContent).join(' | '));

describe('KPI figures', () => {
  it.each([
    [285_600, '$2,856', '.00'],
    [62_832, '$628', '.32'],
    [5, '$0', '.05'],
    [123_456_789, '$1,234,567', '.89'],
  ])('splits %i cents into %s and %s', (cents, whole, fraction) => {
    expect(splitCents(cents)).toEqual({ whole, cents: fraction });
  });

  it('drops ".00" only for whole dollars in short labels', () => {
    expect([formatCentsShort(14_200), formatCentsShort(14_250)]).toEqual(['$142', '$142.50']);
  });

  it('shows the label, the figure with smaller cents, the supporting line and the chart', () => {
    render(
      <KpiCard
        label="Gross Revenue"
        value={<KpiMoney cents={285_600} />}
        support="From 5 stays"
        change={{ label: '+12%', direction: 'up', vs: 'Sep' }}
        chart={
          <StaysBar
            stays={[stay('p1', '2026-10-01', '2026-10-03', 100), stay('p1', '2026-10-05', '2026-10-06', 200)]}
          />
        }
      />,
    );
    // Bold and in ink, a size up from the small grey label it was, so it reads at a glance.
    expect(screen.getByRole('heading', { name: 'Gross Revenue' })).toHaveClass('text-sm', 'font-bold', 'text-ink');
    expect(screen.getByText('.00')).toHaveClass('text-muted');
    expect(screen.getByText('$2,856', { exact: false })).toBeInTheDocument();
    expect(screen.getByText('From 5 stays')).toBeInTheDocument();
    expect(screen.getByText('+12%', { exact: false })).toHaveTextContent('+12%vs. Sep');
  });

  it('gives the change chip a line of its own, kept (empty) when a comparing card has no change this month', () => {
    const change = { label: '−100%', direction: 'down', vs: 'Oct' } as const;
    const { container, rerender } = render(
      <KpiCard label="Gross Revenue" value="$0" support="From 0 stays" change={change} />,
    );
    const slot = () => container.querySelector('[data-change-slot]');
    // A fixed height, the chip's own, so the card is the same height with or without one.
    expect(slot()).toHaveClass('h-[22px]');
    expect(slot()).toHaveTextContent('−100%vs. Oct');
    rerender(<KpiCard label="Gross Revenue" value="$0" support="From 0 stays" change={null} />);
    expect(slot()).toHaveClass('h-[22px]');
    expect(slot()).toBeEmptyDOMElement();
  });

  it('has no chip line on a card that never compares', () => {
    const { container } = render(<KpiCard label="Expenses" value="$0" support="This month" />);
    expect(container.querySelector('[data-change-slot]')).toBeNull();
  });

  it('shows "17 of 31" with the denominator lighter', () => {
    render(<KpiOf value={17} of={31} />);
    expect(screen.getByText('of 31')).toHaveClass('text-muted');
  });
});

describe('KPI charts', () => {
  it('sizes one segment per stay by its gross, and tips each with its dates and gross', () => {
    const { container } = render(
      <StaysBar
        stays={[
          stay('p1', '2026-10-02', '2026-10-05', 50_400),
          stay('p2', '2026-10-06', '2026-10-10', 67_200),
          stay('p1', '2026-10-28', '2026-11-02', 33_600),
        ]}
        propertyNames={
          new Map([
            ['p1', 'Cedar Cabin'],
            ['p2', 'Seaside Loft'],
          ])
        }
      />,
    );
    const segments = [...container.querySelectorAll('[data-segment]')].map((s) => s.parentElement!);
    expect(segments.map((s) => s.style.flexGrow)).toEqual(['50400', '67200', '33600']);
    expect(tips(container)).toEqual([
      'Oct 2 – Oct 5 | Cedar Cabin | $504.00 gross this month',
      'Oct 6 – Oct 10 | Seaside Loft | $672.00 gross this month',
      'Oct 28 – Nov 2 | Cedar Cabin | $336.00 gross this month',
    ]);
  });

  it('leaves out the property with one property', () => {
    const { container } = render(<StaysBar stays={[stay('p1', '2026-10-02', '2026-10-05', 50_400)]} />);
    expect(tips(container)).toEqual(['Oct 2 – Oct 5 | $504.00 gross this month']);
  });

  it('shows an empty track with no stays', () => {
    const { container } = render(<StaysBar stays={[]} />);
    expect(container.querySelectorAll('[data-segment]')).toHaveLength(0);
    expect(container.querySelectorAll('[data-tip]')).toHaveLength(0);
  });

  it.each([
    [2200, '22%'],
    [1350, '13.5%'],
    [null, '0%'],
  ])('fills the fee bar to %s bps', (bps, width) => {
    const { container } = render(<ShareBar shareBps={bps} />);
    expect((container.querySelector('span > span') as HTMLElement).style.width).toBe(width);
  });

  it('marks each day booked, open, partly booked or unavailable', () => {
    const { container } = render(
      <NightsStrip
        month="2026-10"
        nightsByDay={[
          { booked: 1, available: 1 },
          { booked: 0, available: 1 },
          { booked: 1, available: 2 },
          { booked: 0, available: 0 },
        ]}
      />,
    );
    const days = [...container.querySelectorAll('[data-share]')] as HTMLElement[];
    expect(days.map((d) => d.dataset.share)).toEqual(['1', '0', '0.5', '0']);
    expect(days.map((d) => d.style.background)).toEqual([
      'rgb(95, 143, 203)',
      'rgb(227, 228, 225)',
      expect.stringContaining('color-mix'),
      'rgb(241, 242, 238)',
    ]);
    expect(tips(container)).toEqual([
      'Thu, Oct 1 | Booked',
      'Fri, Oct 2 | Open',
      'Sat, Oct 3 | 1 of 2 properties booked',
      'Sun, Oct 4 | Not available (owner stay or block)',
    ]);
  });

  it('marks the days with something on, and tips each day with what is on it', () => {
    const { container } = render(
      <DayMarks
        month="2026-10"
        days={[['Cedar Cabin: Priya · 3 nights'], [], ['Cedar Cabin: Owner stay', 'Seaside Loft: Sam · 2 nights']]}
        color="var(--color-sky-mid)"
        none="No check-ins"
      />,
    );
    expect([...container.querySelectorAll('[data-on]')].map((d) => d.getAttribute('data-on'))).toEqual([
      'true',
      'false',
      'true',
    ]);
    expect(tips(container)).toEqual([
      'Thu, Oct 1 | Cedar Cabin: Priya · 3 nights',
      'Fri, Oct 2 | No check-ins',
      'Sat, Oct 3 | Cedar Cabin: Owner stay | Seaside Loft: Sam · 2 nights',
    ]);
  });

  it('shows the lowest and highest nightly earnings, or dashes', () => {
    const { rerender } = render(<NightlyRange lowCents={14_200} highCents={19_550} />);
    expect(screen.getByText('Low $142')).toBeInTheDocument();
    expect(screen.getByText('High $195.50')).toBeInTheDocument();
    rerender(<NightlyRange lowCents={null} highCents={null} />);
    expect(screen.getByText('Low —')).toBeInTheDocument();
  });
});
