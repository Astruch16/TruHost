import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ApiClient } from '@truhost/api-client';
import { ApiContext } from '../../lib/api-context';
import { MembersCard } from './members-card';

const ok = (data: unknown) => Promise.resolve({ data, response: new Response(null, { status: 200 }) });
const member = (id: string, role: 'OWNER' | 'CLEANER', firstName: string, lastName: string) => ({
  id,
  role,
  propertyId: 'p1',
  user: { id: `u-${id}`, email: `${firstName.toLowerCase()}@example.com`, firstName, lastName },
  createdAt: '2026-01-01T00:00:00Z',
  revokedAt: null,
});

function renderCard(items: unknown[], defaultCleanerId: string | null = null) {
  const post = vi.fn(() => ok({}));
  const api = {
    GET: (path: string) => (path === '/v1/users' ? ok({ items: [] }) : ok({ items })),
    POST: post,
    PATCH: vi.fn(() => ok({})),
  } as unknown as ApiClient;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <ApiContext.Provider value={api}>
      <QueryClientProvider client={client}>
        <MembersCard propertyId="p1" defaultCleanerId={defaultCleanerId} />
      </QueryClientProvider>
    </ApiContext.Provider>,
  );
  return { post };
}

describe('MembersCard', () => {
  it('lists owners and cleaners apart, each with initials, name and email, and marks the default cleaner', async () => {
    renderCard(
      [
        member('m1', 'OWNER', 'Olive', 'Owner'),
        member('m2', 'CLEANER', 'Casey', 'Clean'),
        member('m3', 'CLEANER', 'Dana', 'Dust'),
      ],
      'u-m3',
    );
    await screen.findByText('Olive Owner', { exact: false });
    const owners = screen.getByRole('region', { name: 'Owners' });
    const cleaners = screen.getByRole('region', { name: 'Cleaners' });
    expect(within(owners).getByRole('heading')).toHaveTextContent('Owners1');
    expect(within(cleaners).getByRole('heading')).toHaveTextContent('Cleaners2');

    const olive = within(owners).getByRole('listitem');
    expect(olive).toHaveTextContent('OOOlive Ownerolive@example.com');
    const [casey, dana] = within(cleaners).getAllByRole('listitem');
    expect(casey).toHaveTextContent('Casey Clean');
    expect(casey).not.toHaveTextContent('Default');
    expect(dana).toHaveTextContent('Dana DustDefault');
    // The default cleaner is chosen under Cleaners.
    expect(within(cleaners).getByRole('combobox', { name: 'Default cleaner' })).toBeInTheDocument();
  });

  it('says when a list is empty', async () => {
    renderCard([member('m2', 'CLEANER', 'Casey', 'Clean')]);
    expect(await screen.findByText('No owners yet.')).toBeInTheDocument();
    expect(screen.queryByText('No cleaners yet.')).not.toBeInTheDocument();
  });

  it('asks before removing someone, then revokes their access', async () => {
    const { post } = renderCard([member('m1', 'OWNER', 'Olive', 'Owner')]);
    const remove = await screen.findByRole('button', { name: 'Remove Olive Owner' });
    // Red border and text, with the delete buttons' light red fill on hover.
    expect(remove).toHaveClass('border-danger-mid', 'text-danger-deep', 'hover:bg-danger-tint');
    expect(remove).not.toHaveClass('hover:bg-danger-mid', 'hover:text-white');
    await userEvent.click(remove);
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Olive’s owner access');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Remove access' }));
    expect(post).toHaveBeenCalledWith('/v1/memberships/{id}/revoke', { params: { path: { id: 'm1' } } });
  });

  it('gives someone access from a titled panel below the lists', async () => {
    renderCard([]);
    const form = await screen.findByRole('form', { name: 'Give someone access' });
    expect(within(form).getByRole('heading', { name: 'Give Someone Access' })).toBeInTheDocument();
    // White inside, with a blue border.
    expect(form).toHaveClass('bg-surface', 'border', 'border-primary');
    expect(form).not.toHaveClass('bg-ground');
    expect(within(form).getByRole('button', { name: 'Add' })).toBeInTheDocument();
  });
});
