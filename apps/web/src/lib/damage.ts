import type { DamageReport, DamageSeverity, DamageStatus } from '@truhost/shared';
import type { PillTone } from './styles';

export const SEVERITY_TONE: Record<DamageSeverity, PillTone> = { MINOR: 'blue', MODERATE: 'amber', SEVERE: 'danger' };

export const STATUS_TONE: Record<DamageStatus, PillTone> = {
  DRAFT: 'neutral',
  SUBMITTED: 'lavender',
  ACKNOWLEDGED: 'blue',
  CLAIM_FILED: 'amber',
  RESOLVED: 'sky',
};

const DAY = 86_400_000;
const days = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);

/**
 * Where a report's AirCover claim window stands, for a report not yet claimed or closed: "3 Days to Claim" (urgent
 * when 3 or fewer), "Last Day to Claim", or "Claim Window Closed" (labels, in Title Case). Null when there's no deadline or the claim is filed or done.
 */
export function claimWindow(
  report: Pick<DamageReport, 'claimDeadline' | 'status'>,
  today: string,
): { label: string; urgent: boolean; closed: boolean } | null {
  if (!report.claimDeadline || report.status === 'CLAIM_FILED' || report.status === 'RESOLVED') return null;
  const left = days(today, report.claimDeadline);
  if (left < 0) return { label: 'Claim Window Closed', urgent: false, closed: true };
  if (left === 0) return { label: 'Last Day to Claim', urgent: true, closed: false };
  return { label: `${left} Day${left === 1 ? '' : 's'} to Claim`, urgent: left <= 3, closed: false };
}

/** The steps a report goes through, with when each was reached (null: not yet). The labels are titles (Title Case). */
export function damageTimeline(
  r: Pick<DamageReport, 'submittedAt' | 'acknowledgedAt' | 'claimFiledAt' | 'resolvedAt'>,
) {
  return [
    { key: 'SUBMITTED', label: 'Reported', at: r.submittedAt },
    { key: 'ACKNOWLEDGED', label: 'Acknowledged', at: r.acknowledgedAt },
    { key: 'CLAIM_FILED', label: 'Claim Filed', at: r.claimFiledAt },
    { key: 'RESOLVED', label: 'Resolved', at: r.resolvedAt },
  ] as const;
}

/** Open: not resolved yet. */
export const isOpen = (r: Pick<DamageReport, 'status'>) => r.status !== 'RESOLVED';

/** How the dashboard's Damage reports card orders its reports. */
export type DamageSort = 'newest' | 'deadline' | 'severity' | 'property';

export const DAMAGE_SORT_LABELS: Record<DamageSort, string> = {
  newest: 'Newest',
  deadline: 'Claim deadline',
  severity: 'Severity',
  property: 'Property',
};

const SORT_KEY = 'truhost:damageSort';
const SORTS: readonly DamageSort[] = ['newest', 'deadline', 'severity', 'property'];

/** The sort this browser last chose (a convenience: anything unreadable falls back to newest). */
export function readDamageSort(): DamageSort {
  try {
    const saved = localStorage.getItem(SORT_KEY);
    return SORTS.find((s) => s === saved) ?? 'newest';
  } catch {
    return 'newest';
  }
}

export function saveDamageSort(sort: DamageSort): void {
  try {
    localStorage.setItem(SORT_KEY, sort);
  } catch {
    // Private mode or blocked storage: the choice just isn't remembered.
  }
}

const SEVERITY_RANK: Record<DamageSeverity, number> = { SEVERE: 0, MODERATE: 1, MINOR: 2 };

type Sortable = Pick<DamageReport, 'id' | 'discoveredOn' | 'severity' | 'claimDeadline' | 'status'> & {
  property: { name: string };
};

/** Newest found first (ties by id, so the order is stable). */
const newestFirst = (a: Sortable, b: Sortable) =>
  b.discoveredOn.localeCompare(a.discoveredOn) || a.id.localeCompare(b.id);

/**
 * Reports in the chosen order. Claim deadline puts reports whose claim window is still open first, soonest deadline
 * first, then the rest (claimed, closed or no deadline) newest first. Severity is most severe first; Property is by
 * property name. Within each, newest first.
 */
export function sortDamage<T extends Sortable>(items: readonly T[], sort: DamageSort, today: string): T[] {
  const openDeadline = (r: T) => {
    const w = claimWindow(r, today);
    return w && !w.closed ? r.claimDeadline : null;
  };
  return [...items].sort((a, b) => {
    switch (sort) {
      case 'newest':
        return newestFirst(a, b);
      case 'deadline': {
        const da = openDeadline(a);
        const db = openDeadline(b);
        if (da && db) return da.localeCompare(db) || newestFirst(a, b);
        if (da || db) return da ? -1 : 1;
        return newestFirst(a, b);
      }
      case 'severity':
        return SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || newestFirst(a, b);
      case 'property':
        return a.property.name.localeCompare(b.property.name) || newestFirst(a, b);
    }
  });
}

/** A full page of the Damage page's card grid: four across, three deep. */
export const DAMAGE_PAGE_SIZE = 12;

/**
 * The line at the foot of a report's card: how long is left to claim, or, with no window to count down, where the
 * report stands instead. `tone` picks the colour (urgent red, open amber, the rest grey).
 */
export function claimNote(
  report: Pick<DamageReport, 'claimDeadline' | 'status' | 'booking'>,
  today: string,
): { label: string; tone: 'urgent' | 'open' | 'quiet' } {
  const window = claimWindow(report, today);
  if (window) return { label: window.label, tone: window.closed ? 'quiet' : window.urgent ? 'urgent' : 'open' };
  if (report.status === 'RESOLVED') return { label: 'Closed', tone: 'quiet' };
  if (report.status === 'CLAIM_FILED') return { label: 'Waiting on the Outcome', tone: 'quiet' };
  return { label: report.booking ? 'No Claim Deadline' : 'No Stay Linked', tone: 'quiet' };
}
