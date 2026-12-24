import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AnimatedHeight } from './animated-height';

describe('AnimatedHeight', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('clips a little past its edges while it moves, so shadows of cards inside stay whole', () => {
    let notify: () => void = () => undefined;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: () => void) {
          notify = cb;
        }
        observe() {}
        disconnect() {}
      },
    );
    let height = 100;
    const { container } = render(
      <AnimatedHeight>
        <p>Four cards</p>
      </AnimatedHeight>,
    );
    const outer = container.firstElementChild as HTMLElement;
    Object.defineProperty(outer.firstElementChild, 'offsetHeight', { get: () => height });
    act(() => notify());
    expect(outer.style.height).toBe('100px');
    expect(outer.className).not.toContain('clip-path');

    // The view switches to something taller: it glides, clipped with room for the cards' shadows.
    height = 300;
    act(() => notify());
    expect(outer.style.height).toBe('300px');
    expect(outer).toHaveClass('[clip-path:inset(-1.5rem)]');
    expect(outer).not.toHaveClass('overflow-hidden');
  });
});
