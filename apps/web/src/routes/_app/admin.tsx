import { createFileRoute, Outlet } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { NotAvailable } from '../../components/shell/not-available';
import { RouteLoading } from '../../components/shell/route-loading';
import { useApi } from '../../lib/api-context';
import { isAdmin } from '../../lib/access';
import { queries } from '../../lib/queries';

/** Hides admin screens from non-admins. Convenience only: the API enforces access on every call. */
export const Route = createFileRoute('/_app/admin')({
  component: AdminLayout,
});

function AdminLayout() {
  const me = useQuery(queries.me(useApi()));
  if (!me.data) return <RouteLoading />;
  // Owners and cleaners who open an admin address (a bookmark, a shared link) get a page that says so.
  if (!isAdmin(me.data)) return <NotAvailable />;
  return <Outlet />;
}
