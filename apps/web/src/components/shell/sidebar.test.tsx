import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router';
import { navItems } from '../../lib/nav';
import { Sidebar } from './sidebar';

async function renderSidebar(portal?: string) {
  const onSignOut = vi.fn();
  const router = createRouter({
    routeTree: createRootRoute({
      component: () => (
        <Sidebar items={navItems({ staffRole: 'ADMIN', memberships: [] })} portal={portal} onSignOut={onSignOut} />
      ),
    }),
    history: createMemoryHistory({ initialEntries: ['/admin'] }),
  });
  render(<RouterProvider router={router} />);
  await screen.findByRole('navigation', { name: 'Main' });
  return onSignOut;
}

describe('sidebar', () => {
  it('keeps Log out at the foot, out of the main nav, with the app’s version and build', async () => {
    const onSignOut = await renderSidebar();
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).queryByRole('button', { name: 'Log out' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(onSignOut).toHaveBeenCalled();
    expect(screen.getByText(new RegExp(`TruHost v${__APP_VERSION__}`))).toHaveTextContent(__APP_COMMIT__);
  });

  it('shows the TruHost logo alone, without a tagline under it, linking home', async () => {
    await renderSidebar();
    const logo = screen.getByRole('img', { name: 'TruHost' });
    expect(logo.closest('a')).toHaveAttribute('href', '/');
    expect(screen.queryByText(/vacation rental management/i)).not.toBeInTheDocument();
  });

  it('has no tagline over the night scene at its foot', async () => {
    await renderSidebar();
    expect(screen.queryByText(/Better stays|Higher returns/)).not.toBeInTheDocument();
  });

  it('names the portal under the logo, outside the home link', async () => {
    await renderSidebar('Admin Portal');
    const label = screen.getByText('Admin Portal');
    expect(label.closest('a')).toBeNull();
    expect(label.parentElement).toContainElement(screen.getByRole('img', { name: 'TruHost' }));
  });

  it('groups the admin’s pages under Revenue, Operations and People', async () => {
    await renderSidebar();
    const group = (name: string) =>
      within(screen.getByRole('list', { name }))
        .getAllByRole('link')
        .map((a) => a.textContent);
    expect(group('Revenue')).toEqual(['Bookings', 'Expenses', 'Statements', 'Plans']);
    expect(group('Operations')).toEqual(['Properties', 'Supplies', 'Damage', 'Time Off']);
    expect(group('People')).toEqual(['Team']);
  });
});
