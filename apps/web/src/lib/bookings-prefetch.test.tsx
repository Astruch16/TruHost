import { describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ApiClient } from '@truhost/api-client';
import { ApiContext } from './api-context';
import { usePrefetchBookingsMonth } from './bookings-prefetch';
import { ScopeContext } from './scope';

describe('usePrefetchBookingsMonth', () => {
  it("loads the month's bookings, money tiles and properties for the scoped property when the pointer arrives", async () => {
    const GET = vi.fn(() => Promise.resolve({ data: { items: [] }, response: new Response(null, { status: 200 }) }));
    const qc = new QueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <ApiContext.Provider value={{ GET } as unknown as ApiClient}>
        <ScopeContext.Provider value={{ propertyId: 'p1', setPropertyId: () => undefined }}>
          <QueryClientProvider client={qc}>{children}</QueryClientProvider>
        </ScopeContext.Provider>
      </ApiContext.Provider>
    );
    const { result } = renderHook(() => usePrefetchBookingsMonth('2026-09'), { wrapper });
    expect(GET).not.toHaveBeenCalled();

    result.current.onMouseEnter();
    await waitFor(() => expect(GET).toHaveBeenCalledTimes(3));
    const paths = (GET.mock.calls as unknown as [string, { params?: { query?: Record<string, unknown> } }][]).map(
      ([path, init]) => [path, init?.params?.query?.propertyId],
    );
    expect(paths).toEqual(
      expect.arrayContaining([
        ['/v1/bookings', 'p1'],
        ['/v1/properties', undefined],
      ]),
    );
  });
});
