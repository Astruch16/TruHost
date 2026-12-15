import { useQuery } from '@tanstack/react-query';
import { useApi } from '../../lib/api-context';
import { todayIso } from '../../lib/dates';
import { queries } from '../../lib/queries';
import { TimeOffIllustration } from '../illustrations/time-off';
import { Card } from '../ui/card';
import { LoadError } from '../ui/alert';
import { EmptyState } from '../ui/empty-state';
import { Pill } from '../ui/pill';
import { PageHeader } from '../ui/page-header';
import { RequestTimeOff } from './request-time-off';
import { TimeOffCard } from './time-off-card';
import { TimeOffListSkeleton } from '../skeletons/admin-skeletons';

/**
 * A cleaner's time off: ask for days to be kept free, and see each request and what TruHost decided. Coming up and
 * waiting first; past, declined and cancelled ones below.
 */
export function CleanerTimeOffPage() {
  const api = useApi();
  const list = useQuery(queries.timeOff(api));
  const today = todayIso();
  const items = list.data?.items ?? [];
  const open = items.filter((r) => (r.status === 'PENDING' || r.status === 'APPROVED') && r.endDate >= today);
  const closed = items.filter((r) => !open.includes(r)).reverse();
  const waiting = items.filter((r) => r.status === 'PENDING').length;
  return (
    <>
      <PageHeader
        title="Time Off"
        description="Ask TruHost to keep days free: a holiday, time off, or other work. You’ll see here when it’s approved."
      />
      {/* Two cards side by side whose tops and bottoms line up; stacked on narrower screens. */}
      <div className="grid grid-cols-1 gap-6 @4xl/content:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <RequestTimeOff />
        <Card
          title={<span id="your-requests">Your Requests</span>}
          description="What TruHost decided, and what’s still waiting."
          actions={waiting > 0 && <Pill tone="amber">{waiting} Waiting</Pill>}
          className="flex h-full flex-col"
          labelledBy="your-requests"
        >
          {list.error ? (
            <LoadError what="your time off" onRetry={() => void list.refetch()} retrying={list.isFetching} />
          ) : !list.data ? (
            <TimeOffListSkeleton />
          ) : items.length === 0 ? (
            <div className="flex flex-1 items-center justify-center">
              <EmptyState size="compact" illustration={<TimeOffIllustration />} title="No time off asked for yet">
                Your requests, and what TruHost decides, will show here.
              </EmptyState>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {open.length > 0 && (
                <ul aria-label="Coming up" className="flex flex-col gap-3">
                  {open.map((r) => (
                    <TimeOffCard key={r.id} request={r} inner />
                  ))}
                </ul>
              )}
              {closed.length > 0 && (
                <>
                  <h3 className="mt-2 text-sm font-semibold tracking-[0.06em] text-muted uppercase">Earlier</h3>
                  <ul aria-label="Earlier" className="flex flex-col gap-3">
                    {closed.map((r) => (
                      <TimeOffCard key={r.id} request={r} inner />
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
