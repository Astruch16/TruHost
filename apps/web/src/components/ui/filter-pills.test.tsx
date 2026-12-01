import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FilterPills } from './filter-pills';

const OPTIONS = [
  { key: 'open', label: 'Open', count: 3 },
  { key: 'all', label: 'All', count: 5 },
] as const;

describe('FilterPills', () => {
  it('is a labelled group of toggle buttons with counts, the chosen one pressed', async () => {
    const onChange = vi.fn();
    render(<FilterPills label="Show" options={OPTIONS} value="open" onChange={onChange} />);
    expect(screen.getByRole('group', { name: 'Show' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Open/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /^All/ })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: /^Open/ })).toHaveTextContent('3');
    await userEvent.click(screen.getByRole('button', { name: /^All/ }));
    expect(onChange).toHaveBeenCalledWith('all');
  });
});
