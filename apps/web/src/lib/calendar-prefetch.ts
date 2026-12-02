import { useContext } from 'react';
import { QueryClientContext } from '@tanstack/react-query';
import { ApiContext } from './api-context';
import { monthKey, monthRange } from './months';
import { queries } from './queries';
import { useScope } from './scope';

/** The longest a click on a calendar link waits for it before going anyway (it then fills in as its data arrives). */
export const CALENDAR_OPEN_WAIT_MS = 600;

/**
 * Starts loading what the admin calendar shows for this month (properties, bookings and the month's figures, in the
 * property scope chosen), so a link to it can call this on hover or focus and the page opens complete, without
 * skeletons. Anything already loaded and fresh isn't fetched again. The promise settles when all three have loaded
 * (or failed: the page shows its own error), so a click can wait for them. Does nothing outside the app's providers
 * (tests, fixture previews).
 */
export function usePrefetchCalendar(): () => Promise<void> {
  const qc = useContext(QueryClientContext);
  const api = useContext(ApiContext);
  const { propertyId } = useScope();
  return async () => {
    if (!qc || !api) return;
    const month = monthKey();
    await Promise.all([
      qc.prefetchQuery(queries.properties(api)),
      qc.prefetchQuery(queries.bookings(api, monthRange(month), propertyId ?? undefined)),
      qc.prefetchQuery(queries.dashboard(api, month, propertyId)),
    ]);
  };
}
