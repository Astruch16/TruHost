import type { Ref } from 'react';
import type { RestockUrgency, SupplyState } from '@truhost/shared';
import { cx } from '../../lib/cx';
import { levelText, supplyName, URGENCY_LABELS } from '../../lib/supplies';
import { SupplyBar } from './supply-bar';

/** The level's colour by where the item stands: empty (muted rose), running low (gold), low soon or stocked (muted). */
const LEVEL: Record<RestockUrgency, string> = {
  OUT: 'text-rose-deep',
  LOW: 'text-amber-deep',
  SOON: 'text-muted',
};

/**
 * One supply in a compact list (the admin dashboard's and the owner home's Supplies cards): its name (and property,
 * across several), then its level in words over a small bar on the right. Rows sit between hairlines. `ref` and `lit`
 * are for a row a notification asked for: it lights up (a soft tint and ring) and glides into view.
 */
export function SupplyLevelRow({
  item,
  propertyName,
  ref,
  lit = false,
}: {
  item: {
    name: string;
    levelPct: number | null;
    state: SupplyState;
    thresholdPct: number;
    urgency: RestockUrgency | null;
  };
  propertyName?: string;
  ref?: Ref<HTMLLIElement>;
  lit?: boolean;
}) {
  return (
    <li
      ref={ref}
      data-lit={lit || undefined}
      className={cx(
        'flex items-center gap-3 py-3 first:pt-0 last:pb-0',
        lit && 'animate-spotlight -mx-2 rounded-inner bg-sky-tint/45 px-2 ring-2 ring-primary',
      )}
    >
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-ink">
          {supplyName(item.name)}
          {item.urgency && <span className="sr-only">: {URGENCY_LABELS[item.urgency]}</span>}
        </p>
        {propertyName && <p className="truncate text-sm text-muted">{propertyName}</p>}
      </div>
      <div className="flex w-24 shrink-0 flex-col items-end gap-1.5">
        <span className={cx('text-xs font-semibold', item.urgency ? LEVEL[item.urgency] : 'text-muted')}>
          {levelText(item.levelPct)}
        </span>
        <SupplyBar
          name={item.name}
          levelPct={item.levelPct}
          state={item.state}
          thresholdPct={item.thresholdPct}
          size="sm"
          className="w-full"
        />
      </div>
    </li>
  );
}
