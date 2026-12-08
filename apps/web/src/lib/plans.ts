import type { Plan } from '@truhost/shared';

/** 2200 → "22", 1250 → "12.5": a plan's rate as it is typed into the fee field (see `percentToBps`). */
export const bpsToPercentInput = (bps: number) => String(bps / 100);

/** The plans still on offer, the one with the most properties first; then the archived ones. Names break ties. */
export function groupPlans(plans: readonly Plan[]): { active: Plan[]; archived: Plan[] } {
  const byUse = (a: Plan, b: Plan) => b.properties.length - a.properties.length || a.name.localeCompare(b.name);
  return {
    active: plans.filter((p) => !p.archivedAt).sort(byUse),
    archived: plans.filter((p) => p.archivedAt).sort((a, b) => a.name.localeCompare(b.name)),
  };
}

/** "Sep 1, 2026": the day a plan was archived. */
export const formatArchivedOn = (isoDateTime: string) =>
  new Date(isoDateTime).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' });
