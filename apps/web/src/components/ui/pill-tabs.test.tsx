import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { RenderResult } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PillTabs } from './pill-tabs';

const OPTIONS = [
  { key: 'a', label: 'First' },
  { key: 'b', label: 'Second' },
] as const;

describe('PillTabs', () => {
  it('is a labelled group of toggle buttons with the chosen one pressed', async () => {
    const onChange = vi.fn();
    render(<PillTabs label="Figure" options={OPTIONS} value="a" onChange={onChange} />);
    expect(screen.getByRole('group', { name: 'Figure' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'First' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Second' })).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(screen.getByRole('button', { name: 'Second' }));
    expect(onChange).toHaveBeenCalledWith('b');
  });

  it('shows a count after the label when one is given', () => {
    render(
      <PillTabs
        label="Show"
        options={[
          { key: 'all', label: 'All', count: 7 },
          { key: 'voided', label: 'Voided', count: 1 },
        ]}
        value="all"
        onChange={() => undefined}
      />,
    );
    expect(screen.getByRole('button', { name: 'All 7' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Voided 1' })).toBeTruthy();
  });

  describe('scrolling', () => {
    const { scrollIntoView, scrollTo } = Element.prototype;
    afterEach(() => {
      vi.restoreAllMocks();
      Object.assign(Element.prototype, { scrollIntoView, scrollTo });
    });

    // The bug: a switch far down a page scrolled the window to itself on load (dev runs effects twice, which beat the
    // "not on first paint" guard), so the page opened part way down.
    it('never scrolls the page, on load or on a change, only its own track', async () => {
      const intoView = vi.fn();
      Element.prototype.scrollIntoView = intoView;
      const windowScroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
      const trackScroll = vi.fn();
      Element.prototype.scrollTo = trackScroll;
      const ui = (value: 'a' | 'b') => (
        <StrictMode>
          <PillTabs label="Figure" options={OPTIONS} value={value} onChange={() => undefined} />
        </StrictMode>
      );
      const view: RenderResult = render(ui('a'));
      const group = screen.getByRole('group', { name: 'Figure' });
      vi.spyOn(group, 'getBoundingClientRect').mockReturnValue({ left: 0, right: 100 } as DOMRect);
      vi.spyOn(screen.getByRole('button', { name: 'Second' }), 'getBoundingClientRect').mockReturnValue({
        left: 90,
        right: 160,
      } as DOMRect);
      view.rerender(ui('b'));
      expect(intoView).not.toHaveBeenCalled();
      expect(windowScroll).not.toHaveBeenCalled();
      // Second is cut off on the right by 60px: the track (and only the track) scrolls that far.
      expect(trackScroll).toHaveBeenCalledWith(expect.objectContaining({ left: 60 }));
      expect(trackScroll.mock.contexts.every((el) => el === group)).toBe(true);
    });
  });
});
