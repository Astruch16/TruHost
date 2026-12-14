import { useQueryClient } from '@tanstack/react-query';
import { useApi } from './api-context';
import { monthRange } from './months';
import { queries } from './queries';
import { useScope } from './scope';

/**
 * Starts loading what the Bookings page shows first for `month` (its stays, money tiles and properties, for the
 * property in the switcher or all) when the pointer or focus reaches a link to it, so the page opens ready. Returns
 * props for the link; anything already loaded and fresh isn't fetched again.
 */
export function usePrefetchBookingsMonth(month: string) {
  const api = useApi();
  const qc = useQueryClient();
  const { propertyId } = useScope();
  const prefetch = () => {
    void qc.prefetchQuery(queries.bookings(api, monthRange(month), propertyId || undefined));
    void qc.prefetchQuery(queries.dashboard(api, month, propertyId || null));
    void qc.prefetchQuery(queries.properties(api));
  };
  return { onMouseEnter: prefetch, onFocus: prefetch, onTouchStart: prefetch };
}
