import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { DamageReport } from '@truhost/shared';
import { useApi } from '../../lib/api-context';
import { todayIso } from '../../lib/dates';
import { isOpen } from '../../lib/damage';
import { queries } from '../../lib/queries';
import { switchingStyles } from '../../lib/styles';
import { DamageGrid } from '../damage/damage-grid';
import { DamageReportDialog } from '../damage/damage-report-dialog';
import { DamageIllustration } from '../illustrations/damage';
import { LoadError } from '../ui/alert';
import { AnimatedHeight } from '../ui/animated-height';
import { Card } from '../ui/card';
import { EmptyState } from '../ui/empty-state';
import { PageHeader } from '../ui/page-header';
import { PillTabs } from '../ui/pill-tabs';
import { Lingering } from '../ui/lingering';
import { OwnerDamageBodySkeleton } from '../skeletons/owner-skeletons';

const FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'OPEN', label: 'Open' },
  { key: 'RESOLVED', label: 'Resolved' },
] as const;
type Filter = (typeof FILTERS)[number]['key'];
const MATCH: Record<Filter, (r: DamageReport) => boolean> = {
  ALL: () => true,
  OPEN: isOpen,
  RESOLVED: (r) => !isOpen(r),
};

/**
 * Damage at the owner's properties: what TruHost and the cleaners reported, as photo cards like the admin Damage page
 * (the cover photo, where the report stands, how bad, what and where, the stay it's linked to with dates only, and how
 * the claim is going), with a switch for open and resolved ones. Read-only.
 */
export function OwnerDamagePage({ propertyId }: { propertyId: string | null }) {
  const api = useApi();
  const reports = useQuery(queries.ownerDamage(api, propertyId));
  const owned = useQuery(queries.ownerProperties(api));
  const [open, setOpen] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('ALL');
  const [page, setPage] = useState(1);
  const items = reports.data?.items ?? [];
  // Across all properties, each card names its property when the owner has more than one (even if every report so far
  // is at the same one); narrowed to one property, it goes without saying.
  const many =
    propertyId === null && ((owned.data?.items.length ?? 0) > 1 || new Set(items.map((r) => r.property.id)).size > 1);
  const shown = items.filter(MATCH[filter]);

  return (
    <>
      <PageHeader
        title="Damage"
        description="Damage found at your property after a stay, with photos, and how each claim with the booking site is going."
      />
      {reports.error ? (
        <LoadError what="damage reports" onRetry={() => void reports.refetch()} retrying={reports.isFetching} />
      ) : !reports.data ? (
        <div role="status" aria-label="Loading damage reports">
          <OwnerDamageBodySkeleton />
        </div>
      ) : (
        <Card className={switchingStyles(reports.isPlaceholderData)} tour="owner-damage">
          {items.length === 0 ? (
            <EmptyState size="compact" illustration={<DamageIllustration />} title="No damage reported">
              If a cleaner or TruHost finds damage after a stay, it shows up here with photos, and you’ll get an email.
            </EmptyState>
          ) : (
            <div className="flex flex-col gap-4">
              <PillTabs
                label="Show"
                options={FILTERS.map((f) => ({ ...f, count: items.filter(MATCH[f.key]).length }))}
                value={filter}
                onChange={(next) => {
                  setFilter(next);
                  setPage(1);
                }}
                className="self-start"
              />
              <AnimatedHeight>
                {shown.length === 0 ? (
                  <div className="animate-fade-in">
                    <EmptyState size="compact" illustration={<DamageIllustration />} title="Nothing here">
                      {filter === 'OPEN' ? 'Every report is resolved.' : 'Nothing has been resolved yet.'}
                    </EmptyState>
                  </div>
                ) : (
                  <DamageGrid
                    items={shown}
                    today={todayIso()}
                    showProperty={many}
                    page={page}
                    onPage={setPage}
                    onOpen={setOpen}
                  />
                )}
              </AnimatedHeight>
            </div>
          )}
        </Card>
      )}
      <Lingering value={open}>
        {(id, shown) => (
          <DamageReportDialog reportId={id} open={shown} owner onOpenChange={(o) => !o && setOpen(null)} />
        )}
      </Lingering>
    </>
  );
}
