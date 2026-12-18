import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { DAMAGE_SEVERITY_LABELS, DAMAGE_STATUS_LABELS, type DamageReport } from '@truhost/shared';
import { TriangleAlert } from 'lucide-react';
import { cx } from '../../lib/cx';
import { cardLinkStyles } from '../../lib/styles';
import {
  claimWindow,
  DAMAGE_SORT_LABELS,
  readDamageSort,
  saveDamageSort,
  SEVERITY_TONE,
  sortDamage,
  STATUS_TONE,
  type DamageSort,
} from '../../lib/damage';
import { shortDate } from '../../lib/months';
import { DamageAlertIcon, DamageIllustration } from '../illustrations/damage';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { CardLinkLabel } from '../ui/card-link';
import { Pill } from '../ui/pill';
import { PillTabs } from '../ui/pill-tabs';

/**
 * Dashboard (right rail, under Supplies): every open damage report, each with where it stands and how long is left to
 * claim, in a list that scrolls when there are more than fit. They can be sorted by newest, claim deadline, severity or
 * (across several properties) property, remembered in this browser. "Report damage" and "See all" sit in the header.
 * On a wide screen the card fills the rail down to the bottom of the main column (`className` places it), however
 * short that leaves it: the list scrolls, and with nothing open the illustration and explanation give way.
 */
export function DamagePanel({
  items,
  today,
  showProperty,
  onReport,
  onOpen,
  className,
}: {
  /** Open (unresolved) reports. */
  items: DamageReport[];
  today: string;
  showProperty: boolean;
  onReport: () => void;
  onOpen: (id: string) => void;
  className?: string;
}) {
  const [saved, setSaved] = useState<DamageSort>(readDamageSort);
  // Counts the switches, so the list fades in when re-sorted (but not when the dashboard first loads).
  const [switches, setSwitches] = useState(0);
  // Property only means something across several properties; with one, a saved "Property" reads as newest.
  const sort = saved === 'property' && !showProperty ? 'newest' : saved;
  const choose = (next: DamageSort) => {
    if (next === sort) return;
    setSaved(next);
    setSwitches((n) => n + 1);
    saveDamageSort(next);
  };
  const options = (['newest', 'deadline', 'severity', 'property'] as const)
    .filter((k) => k !== 'property' || showProperty)
    .map((key) => ({ key, label: DAMAGE_SORT_LABELS[key] }));
  const sorted = sortDamage(items, sort, today);
  return (
    <Card
      title="Damage Reports"
      description={items.length ? `${items.length} open` : undefined}
      className={cx('flex flex-col', className)}
      link={
        <Link to="/admin/damage" className={cardLinkStyles}>
          <CardLinkLabel>See All</CardLinkLabel>
        </Link>
      }
      actions={
        <Button size="sm" onClick={onReport}>
          <TriangleAlert aria-hidden className="size-4" /> Report Damage
        </Button>
      }
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        {items.length === 0 ? (
          // Fits whatever room the rail leaves: the illustration, then the explanation, drop out when the card is short
          // (styles.css: .damage-empty).
          <div className="damage-empty flex min-h-0 flex-1 flex-col items-center justify-center gap-2 overflow-hidden text-center">
            <span className="damage-empty-art">
              <DamageIllustration />
            </span>
            <p className="font-bold text-ink">No open damage</p>
            <p className="damage-empty-note max-w-[260px] text-sm text-muted">
              A cleaner or TruHost Admin reports appear here, along with the time remaining to claim.
            </p>
          </div>
        ) : (
          <>
            {items.length > 1 && (
              <PillTabs label="Sort" options={options} value={sort} onChange={choose} className="self-start" />
            )}
            {/* Scrolls when there are more than fit; the last report fades out at the bottom edge to show there's more. */}
            <ul
              key={switches}
              aria-label="Open damage reports"
              className={cx(
                'scroll-area -mr-2 flex max-h-[30rem] min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto pr-2 pb-8',
                '[mask-image:linear-gradient(to_bottom,black_calc(100%-2rem),transparent)] @[68.75rem]/content:max-h-none',
                switches > 0 && 'animate-fade-in',
              )}
            >
              {sorted.map((r) => {
                const window = claimWindow(r, today);
                return (
                  <li key={r.id} className="flex shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpen(r.id)}
                      className="flex w-full items-center gap-3.5 rounded-inner bg-surface p-3 text-left shadow-card-inner transition-colors hover:bg-ground focus-visible:bg-ground"
                    >
                      <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-inner bg-ground">
                        {r.coverThumbUrl ? (
                          <img src={r.coverThumbUrl} alt="" className="size-full object-cover" />
                        ) : (
                          <DamageAlertIcon />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-ink">{r.title}</span>
                        <span className="block truncate text-sm text-muted">
                          {[showProperty ? r.property.name : null, `Found ${shortDate(r.discoveredOn)}`]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                        <span className="mt-1 flex flex-wrap items-center gap-2">
                          <Pill tone={STATUS_TONE[r.status]}>{DAMAGE_STATUS_LABELS[r.status]}</Pill>
                          <Pill tone={SEVERITY_TONE[r.severity]}>{DAMAGE_SEVERITY_LABELS[r.severity]}</Pill>
                          {window && (
                            <span
                              className={cx(
                                'text-xs font-semibold',
                                window.closed ? 'text-muted' : window.urgent ? 'text-danger-deep' : 'text-amber-deep',
                              )}
                            >
                              {window.label}
                            </span>
                          )}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </Card>
  );
}
