import { createFileRoute, notFound } from '@tanstack/react-router';
import { PortalLoading } from '../../components/shell/portal-loading';

/**
 * Dev-only preview of the portal loading screen (it moves to "slow" after 4s and "try again" after 12s). `?page=`
 * picks the portal address whose outline it draws (`/admin/bookings`, `/owner`, `/cleaner`…); without it, the general
 * outline.
 */
export const Route = createFileRoute('/dev/loading')({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  validateSearch: (search: Record<string, unknown>): { page?: string } =>
    typeof search.page === 'string' ? { page: search.page } : {},
  component: LoadingPreview,
});

function LoadingPreview() {
  const { page } = Route.useSearch();
  return <PortalLoading page={page} />;
}
