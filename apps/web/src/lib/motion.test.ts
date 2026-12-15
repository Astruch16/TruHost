import { afterEach, describe, expect, it } from 'vitest';
import { prefersReducedMotion, trackScrollToReveal } from './motion';

describe('prefersReducedMotion', () => {
  afterEach(() => delete document.documentElement.dataset.motion);

  it('follows "Reduce motion" in Settings', () => {
    document.documentElement.dataset.motion = 'reduced';
    expect(prefersReducedMotion()).toBe(true);
  });
});

describe('trackScrollToReveal', () => {
  // A track 200px wide at x=100 (scrolled 50px), and an option at the given screen edges.
  const at = (left: number, right: number) =>
    ({ getBoundingClientRect: () => ({ left, right }) }) as unknown as HTMLElement;
  const track = { scrollLeft: 50, getBoundingClientRect: () => ({ left: 100, right: 300 }) } as unknown as HTMLElement;

  it.each([
    ['fully in view', 120, 180, null],
    ['touching both edges', 100, 300, null],
    ['cut off on the left', 70, 130, 20],
    ['cut off on the right', 260, 340, 90],
    ['wholly off to the right', 400, 460, 210],
  ])('%s', (_, left, right, expected) => {
    expect(trackScrollToReveal(track, at(left, right))).toBe(expected);
  });
});
