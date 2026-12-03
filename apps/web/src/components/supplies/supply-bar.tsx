import type { RestockUrgency, SupplyState } from '@truhost/shared';
import { useState } from 'react';
import { flowMs, flowTimings, quarterPosition } from '../../lib/bar-flow';
import { cx } from '../../lib/cx';
import { checkedAgo, levelText, URGENCY_LABELS } from '../../lib/supplies';
import { Pill } from '../ui/pill';

const FILL: Record<SupplyState, string> = {
  OK: 'bg-sky-mid',
  LOW: 'bg-amber-mid',
  OUT: 'bg-rose-mid',
  UNKNOWN: 'bg-sky-mid',
};

/** Each quarter of the bar, as the levels people tap: ¼, ½, ¾ and Full. */
const QUARTERS = [0, 25, 50, 75] as const;
/** The gap between quarters, in px (Tailwind gap-1). */
const GAP = 4;

/**
 * A supply's level bar, like the statements tracker: four quarter segments that fill in the colour of where the item
 * stands (stocked, running low, out). A level between quarters part-fills its segment. Empty: the segments tinted red.
 * Not checked yet: four dashed segments. On cards (md) a small tick under the bar marks the restock point, which is
 * also in the text beside it ("Restock at 25%") and on hover.
 *
 * A new level flows across the segments like one fill (up left to right, down right to left) and eases to a stop,
 * while the colour fades to the new state's (bar-flow.ts has the timings). Instant under reduced motion (the global
 * rule) and on first paint.
 */
export function SupplyBar({
  name,
  levelPct,
  state,
  thresholdPct,
  size = 'md',
  className,
}: {
  name: string;
  levelPct: number | null;
  state: SupplyState;
  thresholdPct: number;
  /** md: 10px, with the restock tick (cards); sm: 6px (dashboard, lists). */
  size?: 'sm' | 'md';
  className?: string;
}) {
  // The level before the latest change, so the fill knows which way to flow and from where.
  const [current, setCurrent] = useState(levelPct);
  const [previous, setPrevious] = useState(levelPct);
  if (levelPct !== current) {
    setPrevious(current);
    setCurrent(levelPct);
  }
  const timings = flowTimings(previous, levelPct);
  const fade = Math.max(300, flowMs(previous, levelPct));

  return (
    <div className={cx('relative', size === 'md' && 'pb-2', className)}>
      <div
        role="meter"
        aria-label={`${name} level`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={levelPct ?? undefined}
        aria-valuetext={levelText(levelPct)}
        title={`Restock at ${thresholdPct}%`}
        className="grid grid-cols-4 gap-1"
      >
        {QUARTERS.map((from, i) => {
          const filled = levelPct === null ? 0 : Math.min(1, Math.max(0, (levelPct - from) / 25));
          const t = timings[i]!;
          return (
            <span
              key={from}
              aria-hidden
              data-filled={filled}
              className={cx(
                'overflow-hidden rounded-full transition-colors',
                size === 'sm' ? 'h-1.5' : 'h-2.5',
                levelPct === null
                  ? 'border border-dashed border-line'
                  : state === 'OUT'
                    ? 'bg-rose-mid/20'
                    : 'bg-ink/[0.07]',
              )}
              style={{ transitionDuration: `${fade}ms` }}
            >
              <span
                className={cx(
                  'block h-full rounded-full bg-linear-to-b from-white/25 to-transparent',
                  'transition-[width,background-color]',
                  FILL[state],
                )}
                style={{
                  width: `${filled * 100}%`,
                  transitionDuration: `${t.duration}ms, ${fade}ms`,
                  transitionDelay: `${t.delay}ms, 0ms`,
                  transitionTimingFunction: `${t.easing}, ease`,
                }}
              />
            </span>
          );
        })}
      </div>
      {size === 'md' && (
        <span
          aria-hidden
          data-restock-tick
          className="absolute bottom-0 h-1.5 w-0.5 -translate-x-1/2 rounded-full bg-ink/30"
          style={{ left: quarterPosition(thresholdPct, GAP) }}
        />
      )}
    </div>
  );
}

/** The line under a bar: "¼ left · Checked 1 day ago · Restock at 25%". */
export function SupplyMeta({
  levelPct,
  lastCheckedAt,
  thresholdPct,
  showLevel = true,
}: {
  levelPct: number | null;
  lastCheckedAt: string | null;
  thresholdPct: number;
  /** Leave "¼ left" out where it's already shown beside the bar. */
  showLevel?: boolean;
}) {
  const rest = [lastCheckedAt && checkedAgo(new Date(lastCheckedAt)), `Restock at ${thresholdPct}%`].filter(
    (part): part is string => Boolean(part),
  );
  return (
    <p className="text-xs text-muted">
      {showLevel && <span className="font-medium text-ink">{levelText(levelPct)} · </span>}
      {rest.join(' · ')}
    </p>
  );
}

/** Out (red), Running low (amber) or Low soon (blue): where an item on the restock list stands. */
export function UrgencyPill({ urgency }: { urgency: RestockUrgency }) {
  return (
    <Pill tone={urgency === 'OUT' ? 'rose' : urgency === 'LOW' ? 'amber' : 'blue'}>{URGENCY_LABELS[urgency]}</Pill>
  );
}
