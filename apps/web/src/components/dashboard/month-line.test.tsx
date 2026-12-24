import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MonthLine } from './kpi-charts';

const months = ['2026-08', '2026-09', '2026-10', '2026-11'];
const describeMonth = (i: number) => `month ${i}`;

describe('MonthLine', () => {
  it('draws the months as a line, dashed into months to come, with a dot on the latest', () => {
    const { container } = render(
      <MonthLine
        months={months}
        values={[100, 300, 200, 50]}
        upcoming={[false, false, false, true]}
        color="#2E9E6A"
        describe={describeMonth}
      />,
    );
    const paths = [...container.querySelectorAll('path')];
    expect(paths.map((p) => p.getAttribute('stroke-dasharray'))).toEqual([null, null, '3 4']);
    // Only October (the latest month that isn't to come) shows its dot until hovered.
    const dots = [...container.querySelectorAll('.rounded-full.ring-2')];
    expect(dots).toHaveLength(4);
    expect(dots.map((d) => d.classList.contains('opacity-0'))).toEqual([true, true, false, true]);
    expect(container.textContent).toContain('month 2');
    expect([...container.querySelectorAll('.uppercase')].map((l) => l.textContent)).toEqual(['A', 'S', 'O', 'N']);
  });

  it('shows a month standing alone as a dot, and lies flat and grey with nothing above zero', () => {
    const { container, rerender } = render(
      <MonthLine
        months={months}
        values={[100, null, 200, null]}
        upcoming={[false, false, false, false]}
        color="#2E9E6A"
        describe={describeMonth}
      />,
    );
    const dots = [...container.querySelectorAll('.rounded-full.ring-2')];
    expect(dots.map((d) => d.classList.contains('opacity-0'))).toEqual([false, false]);
    expect(container.querySelectorAll('path[stroke]')).toHaveLength(0);

    rerender(
      <MonthLine
        months={months}
        values={[0, 0, 0, 0]}
        upcoming={[false, false, false, false]}
        color="#2E9E6A"
        describe={describeMonth}
      />,
    );
    expect(container.querySelector('path[stroke]')).toHaveAttribute('stroke', 'var(--color-line)');
    expect(container.querySelector('path[fill^="url"]')).toBeNull();
  });
});
