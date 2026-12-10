import type { ReactNode } from 'react';
import { Archive } from 'lucide-react';
import type { Property } from '@truhost/shared';
import { cx } from '../../lib/cx';
import { shortDate } from '../../lib/months';
import { layoutRows } from '../../lib/my-properties';
import { formatArchivedOn } from '../../lib/plans';
import type { Tonight } from '../../lib/properties-overview';
import { IconImage } from '../illustrations/icon-image';
import { Skeleton } from '../ui/skeleton';

function tonightText(t: Tonight): string {
  if (t.state === 'free') {
    return t.nextCheckIn ? `No Bookings Tonight · next check-in ${shortDate(t.nextCheckIn)}` : 'No Bookings Tonight';
  }
  const who = { guest: 'Guest staying', owner: 'Owner staying', blocked: 'Blocked' }[t.state];
  return `${who} until ${shortDate(t.until)}`;
}

function Row({ icon, tone, children }: { icon: ReactNode; tone?: 'on' | 'quiet'; children: ReactNode }) {
  return (
    <li className="flex min-w-0 items-center gap-2.5">
      <span
        aria-hidden
        className={cx('shrink-0 [&>svg]:size-[18px]', tone === 'on' ? 'text-sky-mid' : 'text-sky-deep')}
      >
        {icon}
      </span>
      <span className={cx('min-w-0 truncate', tone === 'quiet' ? 'text-muted' : 'text-ink')}>{children}</span>
    </li>
  );
}

/**
 * What the Properties page adds under a property card's figures, each line with one of TruHost's own icons: its
 * bedrooms and bathrooms, where it stands tonight, its plan and
 * where it's listed. An archived property shows its layout and when it was archived.
 */
export function PropertyCardFacts({
  layout,
  tonight,
  plan,
  listings,
  archivedAt,
}: {
  /** Bedrooms and bathrooms as entered, each on a line of its own ("3 Bedrooms", "2 Bathrooms · 1 Half Bath"). */
  layout: Pick<Property, 'bedrooms' | 'bathrooms' | 'halfBathrooms'>;
  /** `'loading'` shows a placeholder; null (stays couldn't be loaded) leaves the line out. */
  tonight: Tonight | 'loading' | null;
  /** "TruPlan (22%)"; `'loading'` shows a placeholder, null means no plan, undefined (unknown) leaves the line out. */
  plan: string | 'loading' | null | undefined;
  listings: string[];
  archivedAt: string | null;
}) {
  const rows = layoutRows(layout);
  const bedrooms = rows.find((r) => r.type === 'BEDROOM')?.text;
  // Half baths join the bathrooms' line rather than taking one of their own.
  const baths = rows.filter((r) => r.type !== 'BEDROOM').map((r) => r.text);
  const placeholder = <Skeleton className="h-4 w-40" />;
  return (
    <ul className="flex flex-col gap-2 border-t border-line-soft pt-3 text-[13px]">
      {rows.length === 0 ? (
        <Row icon={<IconImage path="rooms/bedroom" size={18} />} tone="quiet">
          Layout not entered
        </Row>
      ) : (
        <>
          {bedrooms && <Row icon={<IconImage path="rooms/bedroom" size={18} />}>{bedrooms}</Row>}
          {baths.length > 0 && <Row icon={<IconImage path="rooms/bathroom" size={18} />}>{baths.join(' · ')}</Row>}
        </>
      )}
      {archivedAt ? (
        <Row icon={<Archive />} tone="quiet">
          Archived {formatArchivedOn(archivedAt)}
        </Row>
      ) : (
        <>
          {tonight !== null && (
            <Row
              icon={<IconImage path="notices/this-week" size={18} />}
              tone={tonight !== 'loading' && tonight.state !== 'free' ? 'on' : undefined}
            >
              {tonight === 'loading' ? placeholder : tonightText(tonight)}
            </Row>
          )}
          {plan !== undefined && (
            <Row icon={<IconImage path="money/management-fee" size={18} />} tone={plan === null ? 'quiet' : undefined}>
              {plan === 'loading' ? placeholder : (plan ?? 'No plan assigned')}
            </Row>
          )}
          <Row
            icon={<IconImage path="expense-categories/internet" size={18} />}
            tone={listings.length ? undefined : 'quiet'}
          >
            {listings.length ? `Listed on ${listings.join(', ')}` : 'Listing Not Synced'}
          </Row>
        </>
      )}
    </ul>
  );
}
