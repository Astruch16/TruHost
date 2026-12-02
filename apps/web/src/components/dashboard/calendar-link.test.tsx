import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import type { ApiClient } from '@truhost/api-client';
import { ApiContext } from '../../lib/api-context';
import { CalendarLink } from './calendar-link';

/** The dashboard with the link, and every other path standing in for the calendar page. */
function renderLink(GET: ApiClient['GET']) {
  const root = createRootRoute();
  const home = createRoute({
    getParentRoute: () => root,
    path: '/',
    component: () => <CalendarLink>Full calendar</CalendarLink>,
  });
  const calendar = createRoute({ getParentRoute: () => root, path: '$', component: () => <p>Calendar page</p> });
  const router = createRouter({
    routeTree: root.addChildren([home, calendar]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <ApiContext.Provider value={{ GET } as unknown as ApiClient}>
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ApiContext.Provider>,
  );
  return router;
}

const ok = (data: unknown) => ({ data, response: new Response(null, { status: 200 }) });

describe('CalendarLink', () => {
  it('waits for the calendar’s data before opening it, so it opens complete', async () => {
    let release!: () => void;
    const loaded = new Promise<void>((resolve) => (release = resolve));
    const GET = vi.fn(() => loaded.then(() => ok({ items: [] })));
    const router = renderLink(GET as unknown as ApiClient['GET']);

    await userEvent.click(await screen.findByRole('link', { name: 'Full calendar' }));
    // Still on the dashboard while the calendar loads, with the link marked busy.
    expect(router.state.location.pathname).toBe('/');
    expect(screen.getByRole('link', { name: 'Full calendar' })).toHaveAttribute('aria-busy', 'true');
    expect(GET).toHaveBeenCalled();

    release();
    expect(await screen.findByText('Calendar page')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/admin/calendar');
  });

  it('opens it anyway if the data is slow, rather than leaving the click unanswered', async () => {
    const GET = vi.fn(() => new Promise(() => undefined)); // never answers
    renderLink(GET as unknown as ApiClient['GET']);

    await userEvent.click(await screen.findByRole('link', { name: 'Full calendar' }));
    expect(await screen.findByText('Calendar page', undefined, { timeout: 2000 })).toBeInTheDocument();
  });
});
