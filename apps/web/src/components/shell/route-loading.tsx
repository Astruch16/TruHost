import { useRouterState } from '@tanstack/react-router';
import { isAuthPath, useInShell } from '../../lib/shell-context';
import { PageSkeleton } from './page-skeleton';
import { PortalLoading } from './portal-loading';

/**
 * Shown while a page's code downloads (pages load on first use). Inside the portal it fills the content area with
 * that page's own outline; for a sign-in page it is the plain white page the form sits on, so a refresh goes white,
 * then the form, with no flash of colour; anywhere else it is the portal's own loading screen.
 */
export function RouteLoading() {
  const inShell = useInShell();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  if (inShell) {
    return (
      <div role="status" aria-label="Loading">
        <PageSkeleton pathname={pathname} />
      </div>
    );
  }
  if (isAuthPath(pathname)) {
    return <div role="status" aria-label="Loading" className="min-h-dvh bg-white" />;
  }
  return <PortalLoading />;
}
