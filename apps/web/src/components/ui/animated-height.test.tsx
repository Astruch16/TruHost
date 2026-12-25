import { act, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AnimatedHeight } from './animated-height';

/** A ResizeObserver stand-in that reports when told to. */
let notify: () => void = () => undefined;

const setup = (bleed?: string) => {
  let height = 100;
  const { container } = render(
    <AnimatedHeight bleed={bleed}>
      <div data-testid="child" />
    </AnimatedHeight>,
  );
  const outer = container.firstElementChild as HTMLElement;
  Object.defineProperty(outer.firstElementChild, 'offsetHeight', { get: () => height });
  act(() => notify());
  return {
    outer,
    resize: (h: number) => {
      height = h;
      act(() => notify());
    },
  };
};

describe('AnimatedHeight', () => {
  beforeEach(() =>
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: () => void) {
          notify = cb;
        }
        observe() {}
        disconnect() {}
      },
    ),
  );
  afterEach(() => vi.unstubAllGlobals());

  it('glides to a new height, clipped a little past its edges so shadows inside stay whole', () => {
    const { outer, resize } = setup();
    expect(outer.style.height).toBe('100px');
    expect(outer.style.clipPath).toBe('');

    resize(300);
    expect(outer.style.height).toBe('300px');
    expect(outer).toHaveAttribute('data-moving');
    expect(outer.style.clipPath).toBe('inset(-1.5rem)');
    expect(outer).toHaveClass('transition-[height]');
  });

  it('clips at its own edge when told to, for content with its own padding', () => {
    const { outer, resize } = setup('0px');
    resize(300);
    expect(outer.style.clipPath).toBe('inset(-0px)');
  });

  it('follows a glide inside it frame by frame instead of gliding after it, so nothing is cut off', () => {
    const { outer, resize } = setup();
    const child = outer.querySelector('[data-testid="child"]')!;
    const transition = (type: string) =>
      act(() => {
        const e = new Event(type, { bubbles: true });
        Object.defineProperty(e, 'propertyName', { value: 'height' });
        child.dispatchEvent(e);
      });

    transition('transitionrun');
    resize(160);
    expect(outer.style.height).toBe('160px');
    expect(outer).not.toHaveAttribute('data-moving');
    expect(outer).not.toHaveClass('transition-[height]');

    transition('transitionend');
    expect(outer).toHaveClass('transition-[height]');
    fireEvent.transitionEnd(outer);
  });
});
