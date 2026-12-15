import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ApiClient } from '@truhost/api-client';
import { ApiContext } from '../lib/api-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router';
import { PropertyCard } from './property-card';

const PROPERTY = {
  id: 'p1',
  name: 'Petersburg Retreat',
  location: 'Chilliwack, BC',
  archived: false,
  hasPlan: true,
  photoUrl: null,
};
const FIGURES = { occupancyBps: 3900, grossCents: 139_856, nightsBooked: 12 };

async function renderCard(wide: boolean, GET = vi.fn(() => new Promise(() => undefined))) {
  const router = createRouter({
    routeTree: createRootRoute({
      component: () => (
        <PropertyCard property={PROPERTY} index={0} revenueLabel="Gross, Oct" figures={FIGURES} wide={wide} />
      ),
    }),
    history: createMemoryHistory({ initialEntries: ['/admin'] }),
  });
  render(
    // The cover photo refreshes its signed link through a query.
    <ApiContext.Provider value={{ GET } as unknown as ApiClient}>
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ApiContext.Provider>,
  );
  await screen.findByText('Petersburg Retreat');
  return GET;
}

describe('property card', () => {
  it('has Edit and Delete buttons beside the link when asked for', async () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    const router = createRouter({
      routeTree: createRootRoute({
        component: () => (
          <PropertyCard
            property={PROPERTY}
            index={0}
            revenueLabel="Gross, Oct"
            figures={FIGURES}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ),
      }),
      history: createMemoryHistory({ initialEntries: ['/admin'] }),
    });
    render(
      <ApiContext.Provider value={{ GET: vi.fn(() => new Promise(() => undefined)) } as unknown as ApiClient}>
        <QueryClientProvider client={new QueryClient()}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </ApiContext.Provider>,
    );
    const link = await screen.findByRole('link', { name: /Petersburg Retreat/ });
    const remove = screen.getByRole('button', { name: 'Delete Petersburg Retreat' });
    // Not inside the link: pressing one doesn't open the property.
    expect(link).not.toContainElement(remove);
    fireEvent.click(remove);
    expect(onDelete).toHaveBeenCalledOnce();
    // Edit turns blue on hover, as Delete turns red.
    expect(screen.getByRole('button', { name: 'Edit Petersburg Retreat' })).toHaveClass('hover:text-primary');
    expect(screen.getByRole('button', { name: 'Delete Petersburg Retreat' })).toHaveClass('hover:text-danger-deep');
    fireEvent.click(screen.getByRole('button', { name: 'Edit Petersburg Retreat' }));
    expect(onEdit).toHaveBeenCalledOnce();
  });

  it('shows occupancy and gross', async () => {
    await renderCard(false);
    expect(screen.getByText('39%')).toBeInTheDocument();
    expect(screen.getByText('$1,398.56')).toBeInTheDocument();
    expect(screen.queryByText('Nights booked')).not.toBeInTheDocument();
    // A card in a grid has no room for icons on its figures.
    expect(document.querySelector('[data-toy-icon]')).not.toBeInTheDocument();
    // Its labels are bold, in ink.
    expect(screen.getByText('Occupancy')).toHaveClass('text-xs', 'font-bold', 'text-ink');
    expect(screen.getByText('Occupancy')).not.toHaveClass('@[34rem]/card:font-bold');
  });

  it('with a row to itself, adds nights booked (shown once the card is wide enough)', async () => {
    await renderCard(true);
    expect(screen.getByText('Nights booked')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    // Each figure has its 3D icon.
    const icon = (label: string) => screen.getByText(label).parentElement?.querySelector('[data-toy-icon]');
    expect(icon('Occupancy')).toHaveAttribute('data-toy-icon', 'rooms/bedroom');
    expect(icon('Nights booked')).toHaveAttribute('data-toy-icon', 'empty-states/no-bookings');
    expect(icon('Gross, Oct')).toHaveAttribute('data-toy-icon', 'empty-states/revenue');
    // And its label is a bold heading once the card is wide enough, like the details above it.
    for (const label of ['Occupancy', 'Nights booked', 'Gross, Oct']) {
      expect(screen.getByText(label)).toHaveClass('@[34rem]/card:text-sm', '@[34rem]/card:font-bold');
    }
    expect(screen.getByRole('link', { name: /Petersburg Retreat/ })).toHaveAttribute('href', '/admin/properties/p1');
  });

  it('starts loading the property and its rooms when the pointer reaches it, so its page opens ready', async () => {
    const GET = await renderCard(false);
    expect(GET).not.toHaveBeenCalled();
    fireEvent.mouseEnter(screen.getByRole('link'));
    expect(GET.mock.calls.map((c) => (c as unknown[])[0])).toEqual([
      '/v1/properties/{id}',
      '/v1/properties/{id}/rooms',
    ]);
  });
});
