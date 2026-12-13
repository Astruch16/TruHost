import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import type { ApiClient } from '@truhost/api-client';
import type { Property } from '@truhost/shared';
import type { ReactNode } from 'react';
import { ApiContext } from '../../lib/api-context';
import type { MyProperty } from '../../lib/my-properties';
import { MyPropertyCard } from './my-property-card';
import { MyPropertyFeature } from './my-property-feature';

const property: Property = {
  id: 'p1',
  name: 'Fixture Cabin',
  description: null,
  airbnbUrl: null,
  vrboUrl: null,
  bookingComUrl: null,
  addressLine1: '1 Example Way',
  addressLine2: null,
  city: 'Whistler',
  province: 'BC',
  postalCode: 'V0N 1B0',
  country: 'CA',
  timeZone: 'America/Vancouver',
  provincialRegistrationNumber: null,
  businessLicenceNumber: null,
  archivedAt: null,
  bedrooms: 3,
  bathrooms: 2,
  halfBathrooms: 1,
  maxGuests: 6,
  checkInTime: '16:00',
  checkOutTime: '11:00',
  coverPhoto: null,
};
const item: MyProperty = { property, role: 'CLEANER', index: 0 };

function renderIn(ui: ReactNode) {
  const root = createRootRoute();
  const page = createRoute({ getParentRoute: () => root, path: '/', component: () => <>{ui}</> });
  const router = createRouter({ routeTree: root.addChildren([page]), history: createMemoryHistory() });
  render(
    <ApiContext.Provider value={{} as ApiClient}>
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ApiContext.Provider>,
  );
}

const icons = () => [...document.querySelectorAll('[data-toy-icon]')].map((e) => e.getAttribute('data-toy-icon'));

describe('a cleaner’s property', () => {
  it('as a feature: "You Clean Here" without a glyph, and the 3D icons for the address and layout', async () => {
    renderIn(<MyPropertyFeature item={item} />);
    const badge = await screen.findByText('You Clean Here');
    expect(badge.querySelector('svg, [aria-hidden]')).toBeNull();
    expect(icons()).toEqual(['details/address', 'rooms/bedroom', 'rooms/bathroom', 'rooms/half-bath']);
  });

  it('as a card: "You Clean Here" without a glyph, and the 3D icons for the town and stay times', async () => {
    renderIn(<MyPropertyCard item={item} />);
    const badge = await screen.findByText('You Clean Here');
    expect(badge.querySelector('svg, [aria-hidden]')).toBeNull();
    expect(icons()).toEqual(['details/address', 'details/check-in-out']);
  });
});
