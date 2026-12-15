import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { TriangleAlert } from 'lucide-react';
import { useApi } from '../../lib/api-context';
import { claimWindow } from '../../lib/damage';
import { todayIso } from '../../lib/dates';
import { shortDate } from '../../lib/months';
import { queries } from '../../lib/queries';
import { KpiCard } from '../dashboard/kpi-card';
import { DamageIllustration } from '../illustrations/damage';
import { LoadError } from '../ui/alert';
import { AnimatedHeight } from '../ui/animated-height';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { EmptyState } from '../ui/empty-state';
import { PageHeader } from '../ui/page-header';
import { PillTabs } from '../ui/pill-tabs';
import { DamageGrid } from './damage-grid';
import { DamageReportDialog } from './damage-report-dialog';
import { ReportDamageDialog } from './report-damage-dialog';
import { Lingering } from '../ui/lingering';
import { DamageBodySkeleton } from '../skeletons/admin-skeletons';

const FILTERS = [
  { key: 'OPEN', label: 'Open' },
  { key: 'TO_CLAIM', label: 'Claims to file' },
  { key: 'CLAIM_FILED', label: 'Claim filed' },
  { key: 'RESOLVED', label: 'Resolved' },
  { key: 'ALL', label: 'All' },
  { key: 'ARCHIVED', label: 'Archived' },
] as const;
type Filter = (typeof FILTERS)[number]['key'];

/**
 * Damage reports across the properties (or `propertyId`, the one chosen in the switcher): summary tiles, filters,
 * the reports as a grid of cards (twelve to a page), and reporting. The admin Damage page. Archived reports are only
 * under Archived: the tiles and the other filters leave them out.
 */
export function DamagePage({ propertyId }: { propertyId: string | null }) {
  const api = useApi();
  const reports = useQuery(queries.damageReports(api, 'ALL', propertyId ?? undefined, 'INCLUDE'));
  const properties = useQuery(queries.properties(api));
  const [filter, setFilter] = useState<Filter>('OPEN');
  const [page, setPage] = useState(1);
  const [reporting, setReporting] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const today = todayIso();
  const everything = reports.data?.items ?? [];
  const items = everything.filter((r) => !r.archivedAt);
  const archived = everything.filter((r) => r.archivedAt);
  const toClaim = (r: (typeof items)[number]) => {
    const w = claimWindow(r, today);
    return r.status !== 'DRAFT' && w !== null && !w.closed;
  };
  const match: Record<Exclude<Filter, 'ARCHIVED'>, (r: (typeof items)[number]) => boolean> = {
    OPEN: (r) => r.status !== 'RESOLVED',
    TO_CLAIM: toClaim,
    CLAIM_FILED: (r) => r.status === 'CLAIM_FILED',
    RESOLVED: (r) => r.status === 'RESOLVED',
    ALL: () => true,
  };
  const pick = (f: Filter) => (f === 'ARCHIVED' ? archived : items.filter(match[f]));
  const count = (f: Filter) => pick(f).length;
  const shown = pick(filter);
  const nextDeadline = items
    .filter(toClaim)
    .map((r) => r.claimDeadline!)
    .sort()[0];
  const list = properties.data?.items ?? [];

  return (
    <>
      <PageHeader
        title="Damage Reports"
        description="Guest damage reported by cleaners and TruHost, with photos, for claims with the booking sites."
        actions={
          <Button onClick={() => setReporting(true)} disabled={list.length === 0}>
            <TriangleAlert aria-hidden className="size-4" /> Report Damage
          </Button>
        }
      />
      {reports.error ? (
        <LoadError what="damage reports" onRetry={() => void reports.refetch()} retrying={reports.isFetching} />
      ) : !reports.data ? (
        <div role="status" aria-label="Loading damage reports">
          <DamageBodySkeleton />
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-2 gap-3 @2xl/content:grid-cols-4 @2xl/content:gap-4">
            <KpiCard
              label="Open"
              value={count('OPEN')}
              support={
                items.some((r) => r.status === 'DRAFT')
                  ? `${items.filter((r) => r.status === 'DRAFT').length} still drafts`
                  : 'Not resolved yet'
              }
            />
            <KpiCard
              label="Claims to File"
              value={count('TO_CLAIM')}
              support={
                nextDeadline ? (
                  <>
                    Next due <strong className="text-ink">{shortDate(nextDeadline)}</strong>
                  </>
                ) : (
                  'None due'
                )
              }
            />
            <KpiCard label="Claim Filed" value={count('CLAIM_FILED')} support="Waiting on the outcome" />
            <KpiCard label="Resolved" value={count('RESOLVED')} support="Closed reports" />
          </div>
          <Card>
            <div className="flex flex-col gap-4">
              <PillTabs
                label="Show"
                options={FILTERS.map((f) => ({ ...f, count: count(f.key) }))}
                value={filter}
                onChange={(next) => {
                  setFilter(next);
                  setPage(1);
                }}
                className="self-start"
              />
              {/* Like the dashboard's and Expenses' switches: the pill slides, cards that stay keep their place, new
                  ones fade in, and the card's height glides to fit. */}
              <AnimatedHeight>
                {shown.length === 0 ? (
                  <div className="animate-fade-in">
                    <EmptyState size="compact" illustration={<DamageIllustration />} title="Nothing here">
                      {filter === 'ARCHIVED'
                        ? 'Nothing is archived. Archive a report from its details to put it away here.'
                        : items.length === 0
                          ? 'No damage has been reported. Cleaners can report it from their property page.'
                          : 'No reports match this filter.'}
                    </EmptyState>
                  </div>
                ) : (
                  <DamageGrid
                    items={shown}
                    today={today}
                    showProperty={!propertyId}
                    page={page}
                    onPage={setPage}
                    onOpen={setOpen}
                  />
                )}
              </AnimatedHeight>
            </div>
          </Card>
        </div>
      )}
      {reporting && (
        <ReportDamageDialog
          open
          onOpenChange={(o) => !o && setReporting(false)}
          properties={list}
          initialPropertyId={propertyId ?? undefined}
        />
      )}
      <Lingering value={open}>
        {(id, shown) => <DamageReportDialog reportId={id} open={shown} onOpenChange={(o) => !o && setOpen(null)} />}
      </Lingering>
    </>
  );
}
