import type { Plan } from '@truhost/shared';

/** 2200 → "22", 1250 → "12.5": a plan's rate as it is typed into the fee field (see `percentToBps`). */
export const bpsToPercentInput = (bps: number) => String(bps / 100);

/**
 * The order of the plan cards: the plan with the most properties first, then by name. Whether a plan is on or off
 * plays no part, so a card stays where it is when its switch is flipped.
 */
export function sortPlans(plans: readonly Plan[]): Plan[] {
  return [...plans].sort((a, b) => b.properties.length - a.properties.length || a.name.localeCompare(b.name));
}

/** "Sep 1, 2026": the day a plan was turned off (archived). */
export const formatArchivedOn = (isoDateTime: string) =>
  new Date(isoDateTime).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' });
