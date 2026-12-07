import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { TimeOffQuery } from '@truhost/shared';
import { useApi } from '../../lib/api-context';
import { todayIso } from '../../lib/dates';
import { queries } from '../../lib/queries';
import { TimeOffIllustration } from '../illustrations/time-off';
import { LoadError } from '../ui/alert';
import { AnimatedHeight } from '../ui/animated-height';
import { Card } from '../ui/card';
import { EmptyState } from '../ui/empty-state';
import { PageHeader } from '../ui/page-header';
import { PillTabs } from '../ui/pill-tabs';
import { Skeleton } from '../ui/skeleton';
import { TimeOffCard } from './time-off-card';

type View = 'waiting' | 'approved' | 'all';

/**
 * Admins: cleaners' time off, in one card under a sliding switch. Requests waiting for a decision first (with the
 * cleans each would leave uncovered), then approved time off still to come, or everything.
 */
export function AdminTimeOffPage() {
  const api = useApi();
  const [view, setView] = useState<View>('waiting');
  const today = todayIso();
  const query: TimeOffQuery =
    view === 'waiting' ? { status: 'PENDING' } : view === 'approved' ? { status: 'APPROVED', from: today } : {};
  const list = useQuery(queries.timeOff(api, query));
  const waiting = useQuery(queries.timeOff(api, { status: 'PENDING' }));
  const items = view === 'all' ? [...(list.data?.items ?? [])].reverse() : (list.data?.items ?? []);
  // Only Waiting carries a count: it's what needs a decision.
  const views: { key: View; label: string; count?: number }[] = [
    { key: 'waiting', label: 'Waiting', count: waiting.data?.items.length },
    { key: 'approved', label: 'Approved, coming up' },
    { key: 'all', label: 'All' },
  ];
  return (
    <>
      <PageHeader
        title="Time off"
        description="Days cleaners have asked to keep free. Approve or decline them, and reassign any cleans they’d miss."
      />
      <Card>
        <div className="flex flex-col gap-4">
          {/* The sliding switch the dashboard, Expenses, Damage and Bookings use. */}
          <PillTabs label="Show" options={views} value={view} onChange={setView} className="self-start" />
          {/* The card's height glides to fit when the view changes. */}
          <AnimatedHeight>
            {list.error ? (
              <LoadError what="time off" onRetry={() => void list.refetch()} retrying={list.isFetching} />
            ) : !list.data ? (
              <div
                role="status"
                aria-label="Loading time off"
                className="grid grid-cols-1 gap-3 @3xl/content:grid-cols-2"
              >
                <Skeleton className="h-40 rounded-card" />
                <Skeleton className="h-40 rounded-card" />
              </div>
            ) : items.length === 0 ? (
              <div key={view} className="animate-fade-in">
                <EmptyState
                  size="compact"
                  illustration={<TimeOffIllustration />}
                  title={
                    view === 'waiting'
                      ? 'Nothing waiting'
                      : view === 'approved'
                        ? 'No time off coming up'
                        : 'No requests yet'
                  }
                >
                  When a cleaner asks for days off, you’ll be told and can decide here.
                </EmptyState>
              </div>
            ) : (
              <ul aria-label="Requests" className="grid grid-cols-1 items-start gap-3 @3xl/content:grid-cols-2">
                {items.map((r) => (
                  <TimeOffCard key={r.id} request={r} showCleaner />
                ))}
              </ul>
            )}
          </AnimatedHeight>
        </div>
      </Card>
    </>
  );
}
