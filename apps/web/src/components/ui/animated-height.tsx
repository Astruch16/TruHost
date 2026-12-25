import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { cx } from '../../lib/cx';

/** After a glide inside has ended, size changes this soon after are its last frames, not a change of their own. */
const SETTLE_MS = 120;

/**
 * Lets its height glide when the content inside changes size (a view switch that swaps four cards for a chart),
 * instead of the page below jumping. Clips only while it moves, so tooltips aren't cut off at rest. The clip reaches
 * `bleed` past its edges (1.5rem by default), so the shadows of cards that run edge to edge inside it (the dashboard's
 * figures) stay whole while it moves; content that has its own padding for that (a folding panel) passes `0px` so
 * nothing shows past its edge as it opens.
 *
 * When something inside glides itself (a panel opening within a list), this follows it frame by frame rather than
 * gliding after it, so the content is never cut off while the outer height catches up. The first render takes the
 * content's height at once; CSS turns the glide off under reduced motion.
 */
export function AnimatedHeight({
  children,
  className,
  bleed = '1.5rem',
}: {
  children: ReactNode;
  className?: string;
  bleed?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const last = useRef<number | null>(null);
  // Height glides running inside (another AnimatedHeight), and when the last one ended.
  const inside = useRef(0);
  const settledAt = useRef(0);
  const [height, setHeight] = useState<number | null>(null);
  const [moving, setMoving] = useState(false);
  const [following, setFollowing] = useState(false);

  useLayoutEffect(() => {
    const outer = box.current;
    const el = inner.current;
    if (!outer || !el || typeof ResizeObserver !== 'function') return;
    const fromInside = (e: TransitionEvent) => e.target !== outer && e.propertyName === 'height';
    const started = (e: TransitionEvent) => {
      if (!fromInside(e)) return;
      inside.current += 1;
      setFollowing(true);
      setMoving(false);
    };
    const ended = (e: TransitionEvent) => {
      if (!fromInside(e) || inside.current === 0) return;
      inside.current -= 1;
      if (inside.current === 0) {
        settledAt.current = performance.now();
        setFollowing(false);
      }
    };
    outer.addEventListener('transitionrun', started);
    outer.addEventListener('transitionend', ended);
    outer.addEventListener('transitioncancel', ended);
    const observer = new ResizeObserver(() => {
      const next = el.offsetHeight;
      const tracking = inside.current > 0 || performance.now() - settledAt.current < SETTLE_MS;
      if (!tracking && last.current !== null && Math.abs(last.current - next) > 1) setMoving(true);
      last.current = next;
      setHeight(next);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      outer.removeEventListener('transitionrun', started);
      outer.removeEventListener('transitionend', ended);
      outer.removeEventListener('transitioncancel', ended);
    };
  }, []);

  return (
    <div
      ref={box}
      className={cx(!following && 'transition-[height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]', className)}
      style={{
        ...(height === null ? {} : { height }),
        ...(moving ? { clipPath: `inset(-${bleed})` } : {}),
      }}
      data-moving={moving || undefined}
      onTransitionEnd={(e) => e.target === e.currentTarget && setMoving(false)}
    >
      <div ref={inner}>{children}</div>
    </div>
  );
}
