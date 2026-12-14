import { describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ApiClient } from '@truhost/api-client';
import { ApiContext } from './api-context';
import { usePrefetchStatement } from './statement-query';

describe('usePrefetchStatement', () => {
  it('loads the statement into the cache when the pointer arrives, and only once while it is fresh', async () => {
    const statement = { id: 's1', state: 'DRAFT' };
    const GET = vi.fn(() => Promise.resolve({ data: statement, response: new Response(null, { status: 200 }) }));
    const qc = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000 } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <ApiContext.Provider value={{ GET } as unknown as ApiClient}>
        <QueryClientProvider client={qc}>{children}</QueryClientProvider>
      </ApiContext.Provider>
    );
    const { result } = renderHook(() => usePrefetchStatement('s1'), { wrapper });
    expect(Object.keys(result.current)).toEqual(['onMouseEnter', 'onFocus', 'onTouchStart']);

    result.current.onMouseEnter();
    await waitFor(() => expect(qc.getQueryData(['statements', 'one', 's1'])).toEqual(statement));
    expect(GET).toHaveBeenCalledWith('/v1/statements/{id}', { params: { path: { id: 's1' } } });

    result.current.onFocus();
    await Promise.resolve();
    expect(GET).toHaveBeenCalledTimes(1);
  });
});
