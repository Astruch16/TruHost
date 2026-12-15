import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { Lingering } from './lingering';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const view = (value: string | null) => <Lingering value={value}>{(v, open) => <p data-open={open}>{v}</p>}</Lingering>;

describe('Lingering', () => {
  it('shows nothing until there is a value, then shows it open', () => {
    const { rerender } = render(view(null));
    expect(screen.queryByRole('paragraph')).toBeNull();
    rerender(view('Report 1'));
    expect(screen.getByText('Report 1')).toHaveAttribute('data-open', 'true');
  });

  it('keeps the last value, closed, while it fades out, then removes it', () => {
    const { rerender } = render(view('Report 1'));
    rerender(view(null));
    expect(screen.getByText('Report 1')).toHaveAttribute('data-open', 'false');
    act(() => vi.advanceTimersByTime(300));
    expect(screen.queryByText('Report 1')).toBeNull();
  });

  it('shows a new value straight away, even while the last one is closing', () => {
    const { rerender } = render(view('Report 1'));
    rerender(view(null));
    rerender(view('Report 2'));
    expect(screen.getByText('Report 2')).toHaveAttribute('data-open', 'true');
    act(() => vi.advanceTimersByTime(300));
    expect(screen.getByText('Report 2')).toBeInTheDocument();
  });
});
