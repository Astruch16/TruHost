import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Sparkles } from 'lucide-react';
import { CleanStatusPill } from '../cleaner/clean-status-pill';
import { Pill } from './pill';

describe('Pill', () => {
  it('is white, outlined in its tone with the label in the tone, and has no dot', () => {
    const { container } = render(<Pill tone="sky">Active</Pill>);
    const pill = screen.getByText('Active');
    expect(pill).toHaveClass('bg-surface', 'text-sky-deep', 'ring-sky-mid', 'ring-[1.5px]');
    expect(pill.childElementCount).toBe(0);
    expect(container.querySelector('[data-pulse]')).toBeNull();
  });

  it.each([
    ['blue', 'ring-blue-mid', 'text-blue-deep'],
    ['lavender', 'ring-lavender-mid', 'text-lavender-deep'],
    ['amber', 'ring-amber-mid', 'text-amber-deep'],
    ['rose', 'ring-rose-mid', 'text-rose-deep'],
    ['neutral', 'ring-muted/50', 'text-muted'],
    ['danger', 'ring-danger-mid', 'text-danger-deep'],
  ] as const)('outlines %s in its own colour', (tone, ring, text) => {
    render(<Pill tone={tone}>Label</Pill>);
    expect(screen.getByText('Label')).toHaveClass('bg-surface', ring, text);
  });

  it('pulses only when asked, takes an icon, and can be a plain label', () => {
    const { container, rerender } = render(
      <Pill tone="amber" pulse>
        In progress
      </Pill>,
    );
    // The ring it sends out is in the tone's colour, and decorative.
    expect(container.querySelector('[data-pulse]')).toHaveClass(
      'motion-safe:animate-[pill-pulse_1.8s_cubic-bezier(0,0,0.2,1)_infinite]',
      'text-amber-mid',
    );
    expect(container.querySelector('[data-pulse]')).toHaveAttribute('aria-hidden', 'true');
    rerender(
      <Pill tone="lavender" icon={<Sparkles data-testid="mark" />}>
        You Clean Here
      </Pill>,
    );
    expect(screen.getByTestId('mark').parentElement).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByTestId('mark').parentElement).toHaveClass('text-lavender-mid');
    expect(screen.getByText('You Clean Here')).toHaveClass('ring-lavender-mid');
    rerender(<Pill plain>2 bedrooms</Pill>);
    expect(screen.getByText('2 bedrooms')).toHaveClass('bg-surface', 'text-muted', 'ring-line', 'ring-1');
    expect(container.querySelector('[aria-hidden]')).toBeNull();
  });

  it('turns frosted on the deep blue, the tone kept in a light outline', () => {
    render(
      <Pill tone="amber" glass>
        Estimated
      </Pill>,
    );
    expect(screen.getByText('Estimated')).toHaveClass('bg-white/10', 'text-white', 'ring-amber-light');
    expect(screen.getByText('Estimated')).not.toHaveClass('bg-surface');
  });

  it('keeps dark solid, outlined in gold', () => {
    render(<Pill tone="dark">Out</Pill>);
    expect(screen.getByText('Out')).toHaveClass('bg-ink', 'text-white', 'ring-amber-light');
  });
});

describe('CleanStatusPill', () => {
  it('pulses a clean in progress, and no other status', () => {
    const { container, rerender } = render(<CleanStatusPill status="IN_PROGRESS" />);
    expect(screen.getByText('In progress')).toBeInTheDocument();
    expect(container.querySelector('[data-pulse]')).not.toBeNull();
    for (const status of ['SCHEDULED', 'COMPLETE', 'CANCELLED'] as const) {
      rerender(<CleanStatusPill status={status} />);
      expect(container.querySelector('[data-pulse]')).toBeNull();
    }
  });
});
