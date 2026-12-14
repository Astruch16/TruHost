import { useQueryClient } from '@tanstack/react-query';
import { useApi } from './api-context';
import { queries } from './queries';

/**
 * Starts loading a statement when the pointer or focus reaches a link to it (Review, Release, View), so its page
 * opens ready instead of cutting to a skeleton. Returns props for the link; a statement already loaded and fresh isn't
 * fetched again.
 */
export function usePrefetchStatement(statementId: string) {
  const api = useApi();
  const qc = useQueryClient();
  const prefetch = () => void qc.prefetchQuery(queries.statement(api, statementId));
  return { onMouseEnter: prefetch, onFocus: prefetch, onTouchStart: prefetch };
}
