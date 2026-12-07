import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ApiClient } from '@truhost/api-client';
import { useState } from 'react';
import { ApiContext } from '../../lib/api-context';
import { devDamageMany } from '../../lib/dev-damage-fixtures';
import { DamageGrid } from './damage-grid';
import { DamagePage } from './damage-page';

const TODAY = '2026-12-07';
const cards = () => within(screen.getByRole('list', { name: 'Damage reports' })).getAllByRole('button');

function Grid({ count, onOpen = () => {} }: { count: number; onOpen?: (id: string) => void }) {
  const [page, setPage] = useState(1);
  return (
    <DamageGrid
      items={devDamageMany(count, TODAY)}
      today={TODAY}
      showProperty
      page={page}
      onPage={setPage}
      onOpen={onOpen}
    />
  );
}

describe('damage grid', () => {
  it('shows up to twelve reports with no pager', () => {
    render(<Grid count={12} />);
    expect(cards()).toHaveLength(12);
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.queryByText(/Showing/)).not.toBeInTheDocument();
  });

  it('splits more than twelve into pages, stepped through with the pager', async () => {
    const user = userEvent.setup();
    render(<Grid count={30} />);
    const pager = screen.getByRole('navigation', { name: 'Damage report pages' });
    expect(cards()).toHaveLength(12);
    expect(screen.getByText(/Showing/)).toHaveTextContent('Showing 1–12 of 30');
    expect(within(pager).getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page');
    expect(within(pager).getByRole('button', { name: 'Previous page' })).toBeDisabled();

    await user.click(within(pager).getByRole('button', { name: 'Next page' }));
    expect(screen.getByText(/Showing/)).toHaveTextContent('Showing 13–24 of 30');
    expect(within(pager).getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page');

    await user.click(within(pager).getByRole('button', { name: 'Page 3' }));
    expect(cards()).toHaveLength(6);
    expect(screen.getByText(/Showing/)).toHaveTextContent('Showing 25–30 of 30');
    expect(within(pager).getByRole('button', { name: 'Next page' })).toBeDisabled();
  });

  it('says what each report is and opens it', async () => {
    const onOpen = vi.fn();
    render(<Grid count={5} onOpen={onOpen} />);
    const first = cards()[0]!;
    expect(first).toHaveTextContent('Wine stain on the sofa');
    expect(first).toHaveTextContent('Fixture Suite · Living room');
    expect(first).toHaveTextContent('Found Dec 7 · Jordan Guest Dec 4–Dec 7');
    expect(first).toHaveTextContent('14 days to claim');
    expect(first).toHaveTextContent('1 photo');
    await userEvent.setup().click(first);
    expect(onOpen).toHaveBeenCalledWith('m01');
  });
});

describe('damage page', () => {
  it('goes back to the first page when the filter changes', async () => {
    const user = userEvent.setup();
    const reports = devDamageMany(30, TODAY);
    const GET = vi.fn((path: string) =>
      Promise.resolve({
        data: { items: path === '/v1/damage-reports' ? reports : [{ id: 'p1', name: 'Fixture Suite' }] },
        response: new Response(null, { status: 200 }),
      }),
    );
    render(
      <ApiContext.Provider value={{ GET } as unknown as ApiClient}>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <DamagePage propertyId={null} />
        </QueryClientProvider>
      </ApiContext.Provider>,
    );
    // 25 of the 30 are open: three pages.
    expect(await screen.findByText(/Showing/)).toHaveTextContent('Showing 1–12 of 25');
    await user.click(screen.getByRole('button', { name: 'Page 3' }));
    expect(screen.getByText(/Showing/)).toHaveTextContent('Showing 25 of 25');

    await user.click(within(screen.getByRole('group', { name: 'Show' })).getByRole('button', { name: /^All/ }));
    expect(screen.getByText(/Showing/)).toHaveTextContent('Showing 1–12 of 30');
    expect(screen.getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page');
  });
});
