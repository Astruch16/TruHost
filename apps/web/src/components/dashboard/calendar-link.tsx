import { useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { Link, useRouter } from '@tanstack/react-router';
import { CALENDAR_OPEN_WAIT_MS, usePrefetchCalendar } from '../../lib/calendar-prefetch';
import { cx } from '../../lib/cx';

/**
 * A link to the full calendar. Pointing at it (or focusing it) starts loading the calendar's page and data. Clicking
 * it waits for them (briefly, at most CALENDAR_OPEN_WAIT_MS), then cross-fades once, straight to the finished
 * calendar, rather than fading to placeholders that fill in a moment later. A click that opens a new tab or window is
 * left to the browser.
 */
export function CalendarLink({ className, children }: { className?: string; children: ReactNode }) {
  const prefetch = usePrefetchCalendar();
  const router = useRouter();
  const [opening, setOpening] = useState(false);
  const busy = useRef(false);

  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (busy.current) return;
    busy.current = true;
    setOpening(true);
    const ready = Promise.all([prefetch(), router.preloadRoute({ to: '/admin/calendar' })]);
    const enough = new Promise((resolve) => setTimeout(resolve, CALENDAR_OPEN_WAIT_MS));
    void Promise.race([ready, enough])
      .catch(() => undefined)
      .then(() => router.navigate({ to: '/admin/calendar', viewTransition: true }))
      .finally(() => {
        busy.current = false;
        setOpening(false);
      });
  };

  return (
    <Link
      to="/admin/calendar"
      viewTransition
      className={cx(className, opening && 'cursor-progress')}
      aria-busy={opening || undefined}
      onMouseEnter={() => void prefetch()}
      onFocus={() => void prefetch()}
      onTouchStart={() => void prefetch()}
      onClick={onClick}
    >
      {children}
    </Link>
  );
}
