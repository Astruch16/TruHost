import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { SPOTLIGHT_MS, SPOTLIGHT_WAIT_MS, requestSpotlight, useSpotlight } from './spotlight';

function Item({ id }: { id: string }) {
  const { ref, lit } = useSpotlight<HTMLDivElement>(id);
  return (
    <div ref={ref} data-testid={id} data-lit={lit || undefined}>
      {id}
    </div>
  );
}

describe('spotlight', () => {
  const scroll = vi.fn();
  beforeEach(() => {
    vi.useFakeTimers();
    Element.prototype.scrollIntoView = scroll;
    scroll.mockClear();
  });
  afterEach(() => vi.useRealTimers());

  it('lights the asked-for item, glides it to the middle, then lets it go', () => {
    render(
      <>
        <Item id="a" />
        <Item id="b" />
      </>,
    );
    act(() => requestSpotlight('b'));
    expect(screen.getByTestId('b')).toHaveAttribute('data-lit');
    expect(screen.getByTestId('a')).not.toHaveAttribute('data-lit');
    act(() => vi.advanceTimersByTime(200));
    expect(scroll).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' });
    act(() => vi.advanceTimersByTime(SPOTLIGHT_MS));
    expect(screen.getByTestId('b')).not.toHaveAttribute('data-lit');
  });

  it('waits for an item that appears later (its data loading), but not for ever', () => {
    act(() => requestSpotlight('late'));
    act(() => vi.advanceTimersByTime(2_000));
    const { unmount } = render(<Item id="late" />);
    expect(screen.getByTestId('late')).toHaveAttribute('data-lit');
    unmount();

    act(() => requestSpotlight('stale'));
    act(() => vi.advanceTimersByTime(SPOTLIGHT_WAIT_MS + 1));
    render(<Item id="stale" />);
    expect(screen.getByTestId('stale')).not.toHaveAttribute('data-lit');
  });

  it('is taken once: the item showing again later does not light up', () => {
    const { unmount } = render(<Item id="once" />);
    act(() => requestSpotlight('once'));
    act(() => vi.advanceTimersByTime(SPOTLIGHT_MS + 10));
    unmount();
    render(<Item id="once" />);
    expect(screen.getByTestId('once')).not.toHaveAttribute('data-lit');
  });
});
