import { useEffect, useState } from 'react';
import { cx } from '../../lib/cx';
import { portalOf, sidebarSketch } from '../../lib/page-skeleton';
import { beginLoading, endLoading, useLoadStage, useOnline } from '../../lib/use-load-stage';
import { Button } from '../ui/button';
import { Skeleton } from '../ui/skeleton';
import { Spinner } from '../ui/spinner';
import { Logo } from './logo';
import { NavScene } from './nav-scene';
import { PageSkeleton } from './page-skeleton';

/**
 * What people see between signing in (or refreshing) and the portal being ready: the portal's own frame (the sidebar
 * as their portal draws it, the top bar) around the outline of the very page that's loading, so the real page lands
 * on it without anything moving. A slim bar runs along the top and a small status pill floats at the foot, out of the
 * page's way, so the outline sits exactly where the page will.
 *
 * It replaces a page that is already gone (sign-in, or nothing yet), so it fades in at once rather than leaving a
 * blank screen; one that continues a loading screen already showing appears without a fade. On a slow connection
 * it says so after a few seconds, offers to try again after a while, and notices when the device is offline.
 */
export function PortalLoading({
  onRetry,
  page,
}: {
  onRetry?: () => void;
  /** Dev preview: draw this address's page. */ page?: string;
}) {
  const [session] = useState(() => beginLoading());
  useEffect(() => () => endLoading(), []);
  // The address being loaded (a refresh, or arriving from sign-in): read from the browser, as the router may not be
  // ready yet.
  const pathname = page ?? window.location.pathname;
  const stage = useLoadStage(session.since);
  const online = useOnline();
  const portal = portalOf(pathname);
  const message = !online
    ? 'You’re offline. We’ll carry on as soon as your connection is back.'
    : stage === 'loading'
      ? 'Loading your portal…'
      : stage === 'slow'
        ? 'Still loading. This can take a moment on a slower connection.'
        : 'This is taking longer than usual. Check your connection, or try again.';

  return (
    <div className={cx('min-h-dvh bg-ground lg:pl-[248px]', !session.instant && 'animate-fade-in')}>
      {online && stage !== 'stuck' && (
        <div aria-hidden className="fixed inset-x-0 top-0 z-50 h-[3px] overflow-hidden">
          <div className="animate-load-bar h-full w-1/3 rounded-full bg-gradient-to-r from-sky-light/0 via-sky-mid to-sky-light/0" />
        </div>
      )}

      <aside aria-hidden className="fixed inset-y-0 left-0 z-30 hidden w-[248px] lg:block">
        <SidebarPlaceholder pathname={pathname} />
      </aside>

      <div className="@container/content flex min-w-0 flex-col">
        <header
          aria-hidden
          className="mx-auto flex w-full max-w-[1680px] items-center gap-2 px-4 pt-4 @2xl/content:px-8 @2xl/content:pt-6 @[100rem]/content:px-10"
        >
          <Skeleton
            className={cx(
              'size-11 shrink-0 rounded-full bg-line/80! lg:hidden',
              portal === 'owner' && 'hidden md:block',
            )}
          />
          <div className="min-w-0 flex-1">
            {/* The property switcher, as it will look: photo, name and city, and its arrows. */}
            <div className="flex min-h-12 w-full max-w-xs items-center gap-3 rounded-control bg-surface shadow-card py-1.5 pr-4 pl-1.5">
              <Skeleton className="size-9 shrink-0 rounded-[calc(var(--radius-control)-6px)]" />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <Skeleton className="h-3 w-32 rounded-full" />
                <Skeleton className="h-2.5 w-20 rounded-full" />
              </div>
              <Skeleton className="size-4 shrink-0 rounded" />
            </div>
          </div>
          {portal !== 'cleaner' && <Skeleton className="size-11 shrink-0 rounded-full bg-line/80!" />}
          {/* The profile menu: picture, then name and role on wider screens. */}
          <div className="flex min-h-11 items-center gap-3 rounded-control bg-surface shadow-card p-1 sm:pr-4">
            <Skeleton className="size-10 shrink-0 rounded-[calc(var(--radius-control)-4px)]" />
            <div className="hidden flex-col gap-1.5 sm:flex">
              <Skeleton className="h-3 w-24 rounded-full" />
              <Skeleton className="h-2.5 w-14 rounded-full" />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1680px] flex-1 px-4 py-6 @2xl/content:px-8 @2xl/content:py-8 @[100rem]/content:px-10">
          <PageSkeleton pathname={pathname} />
        </main>
      </div>

      {/* The status, floating at the foot of the page area (clear of the sidebar), so it never pushes the outline. */}
      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-40 flex justify-center px-4 lg:left-[248px]">
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-auto flex max-w-full animate-pop-in flex-wrap items-center justify-center gap-x-3 gap-y-2 rounded-full bg-surface/95 py-2.5 pr-5 pl-4 text-sm font-medium text-ink shadow-[0_10px_30px_-12px_rgba(19,74,115,0.35),0_1px_3px_rgba(19,74,115,0.08)] ring-1 ring-line backdrop-blur"
        >
          {online && stage !== 'stuck' && <Spinner className="size-4 text-sky-mid" />}
          <span>{message}</span>
          {stage === 'stuck' && (
            <Button variant="secondary" size="sm" onClick={onRetry ?? (() => window.location.reload())}>
              Try Again
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/** The sidebar as it will look: the logo and portal name, and placeholders grouped as that portal's menu is. */
function SidebarPlaceholder({ pathname }: { pathname: string }) {
  const { portal, groups } = sidebarSketch(pathname);
  let row = 0;
  return (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden bg-sidebar">
      <div className="px-6 pt-7 pb-4">
        <div className="relative inline-block">
          <Logo />
          {portal && (
            <p className="pointer-events-none absolute top-[55px] left-[86px] text-[10.5px] leading-none font-bold tracking-[0.14em] whitespace-nowrap text-sidebar-accent uppercase">
              {portal}
            </p>
          )}
        </div>
      </div>
      <div className="relative z-10 px-3 py-0.5">
        {groups.map((group, g) => (
          <div key={g} className={cx(g > 0 && 'mt-2.5 border-t border-white/12 pt-2.5')}>
            {group.section && (
              <p className="px-3.5 pt-1.5 pb-1.5 font-section text-[15px] font-semibold tracking-[0.01em] text-sidebar-accent/70">
                {group.section}
              </p>
            )}
            <div className="flex flex-col gap-0.5">
              {Array.from({ length: group.count }, () => {
                const i = row++;
                return (
                  <div key={i} className="flex min-h-10 items-center gap-3 px-3.5">
                    <div className="size-[18px] shrink-0 animate-skeleton rounded-md bg-white/12" />
                    <div
                      className="h-3.5 animate-skeleton rounded-full bg-white/12"
                      style={{ width: `${[52, 44, 58, 40, 50, 36, 46][i % 7]}%` }}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="sidebar-foot pointer-events-none relative mt-auto min-h-0 flex-1 basis-0 overflow-hidden">
        <NavScene className="sidebar-scene absolute inset-x-0 bottom-0 h-[min(330px,100%)] w-full" />
      </div>
      <div className="relative z-10 flex-none bg-[#0a1827] px-3 pt-1 pb-4">
        {[30, 34].map((w) => (
          <div key={w} className="flex min-h-10 items-center gap-3 px-3.5">
            <div className="size-[18px] shrink-0 animate-skeleton rounded-md bg-white/10" />
            <div className="h-3.5 animate-skeleton rounded-full bg-white/10" style={{ width: `${w}%` }} />
          </div>
        ))}
        <div className="mt-1 px-3.5">
          <div className="h-3 w-24 animate-skeleton rounded-full bg-white/8" />
        </div>
      </div>
    </div>
  );
}
