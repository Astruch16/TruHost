import type { ReactNode } from 'react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { splitCents } from '../../lib/money';
import { useTweened } from '../../lib/motion';
import { Pill } from '../ui/pill';

export interface KpiChange {
  label: string;
  /** Direction only; the label carries the number. */
  direction: 'up' | 'down' | 'flat';
  vs: string;
}

/**
 * One KPI tile, Option A in docs/design/KpiCards.dc.html: no icon, the number leads. Label (bold, in ink, so it
 * reads at a glance), large figure, supporting line (with the "vs. previous month" chip when there is one) and one small chart.
 */
export function KpiCard({
  label,
  value,
  support,
  change,
  chart,
}: {
  label: string;
  value: ReactNode;
  support: ReactNode;
  change?: KpiChange | null;
  /** One small chart along the bottom; optional where there's nothing worth charting. */
  chart?: ReactNode;
}) {
  return (
    <section className="@container/kpi flex min-w-0 flex-col gap-1.5 rounded-2xl border border-line bg-surface px-4 py-4 @2xl/content:px-[22px] @2xl/content:py-5">
      <h3 className="text-sm font-bold text-balance text-ink">{label}</h3>
      {/* The board's 32px wherever the card is wide enough (its own width, not the page's). */}
      <p className="figure text-[1.625rem] leading-[1.15] font-bold tracking-[-0.03em] whitespace-nowrap text-ink @[13rem]/kpi:text-[2rem]">
        {value}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[13px] text-muted">
        <span className="min-w-0">{support}</span>
        {change && (
          <Pill
            tone={change.direction === 'up' ? 'sky' : change.direction === 'down' ? 'danger' : 'neutral'}
            icon={
              change.direction === 'up' ? (
                <ArrowUpRight />
              ) : change.direction === 'down' ? (
                <ArrowDownRight />
              ) : undefined
            }
            className="figure"
          >
            {change.label}
            <span className="font-normal">vs {change.vs}</span>
          </Pill>
        )}
      </div>
      {chart && <div className="mt-auto pt-2.5">{chart}</div>}
    </section>
  );
}

/**
 * "$2,856" large, ".00" smaller and lighter. When the figure changes (another month), it rolls to the new value
 * over a moment rather than jumping; only the display moves, landing exactly on the API's figure.
 */
export function KpiMoney({ cents }: { cents: number }) {
  const shown = Math.round(useTweened([cents], cents)[0] ?? cents);
  const { whole, cents: fraction } = splitCents(shown);
  return (
    <>
      {whole}
      <span className="text-[0.625em] text-muted">{fraction}</span>
    </>
  );
}

/** "17 of 31": the denominator smaller and lighter. Rolls to a new value like KpiMoney. */
export function KpiOf({ value, of }: { value: number; of: number }) {
  const shown = Math.round(useTweened([value], value)[0] ?? value);
  return (
    <>
      {shown} <span className="text-[0.625em] text-muted">of {of}</span>
    </>
  );
}
