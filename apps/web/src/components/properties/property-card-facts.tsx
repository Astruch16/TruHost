import type { ReactNode } from 'react';
import { Archive, BedDouble, Globe, Moon, Shield } from 'lucide-react';
import { cx } from '../../lib/cx';
import { shortDate } from '../../lib/months';
import { formatArchivedOn } from '../../lib/plans';
import type { Tonight } from '../../lib/properties-overview';
import { Skeleton } from '../ui/skeleton';

function tonightText(t: Tonight): string {
  if (t.state === 'free') {
    return t.nextCheckIn ? `Free tonight · next check-in ${shortDate(t.nextCheckIn)}` : 'Free tonight · nothing booked';
  }
  const who = { guest: 'Guest staying', owner: 'Owner staying', blocked: 'Blocked' }[t.state];
  return `${who} until ${shortDate(t.until)}`;
}

function Row({ icon, tone, children }: { icon: ReactNode; tone?: 'on' | 'quiet'; children: ReactNode }) {
  return (
    <li className="flex min-w-0 items-center gap-2.5">
      <span aria-hidden className={cx('shrink-0 [&>svg]:size-4', tone === 'on' ? 'text-sky-mid' : 'text-muted/80')}>
        {icon}
      </span>
      <span className={cx('min-w-0 truncate', tone === 'quiet' ? 'text-muted' : 'text-ink')}>{children}</span>
    </li>
  );
}

/**
 * What the Properties page adds under a property card's figures: its layout, where it stands tonight, its plan and
 * where it's listed. An archived property shows its layout and when it was archived.
 */
export function PropertyCardFacts({
  layout,
  tonight,
  plan,
  listings,
  archivedAt,
}: {
  /** "3 bedrooms · 2.5 baths · sleeps 6", or null when not entered. */
  layout: string | null;
  /** `'loading'` shows a placeholder; null (stays couldn't be loaded) leaves the line out. */
  tonight: Tonight | 'loading' | null;
  /** "TruPlan · 22%"; `'loading'` shows a placeholder, null means no plan, undefined (unknown) leaves the line out. */
  plan: string | 'loading' | null | undefined;
  listings: string[];
  archivedAt: string | null;
}) {
  const placeholder = <Skeleton className="h-4 w-40" />;
  return (
    <ul className="flex flex-col gap-2 border-t border-line-soft pt-3 text-[13px]">
      <Row icon={<BedDouble />} tone={layout ? undefined : 'quiet'}>
        {layout ? layout.charAt(0).toUpperCase() + layout.slice(1) : 'Layout not entered'}
      </Row>
      {archivedAt ? (
        <Row icon={<Archive />} tone="quiet">
          Archived {formatArchivedOn(archivedAt)}
        </Row>
      ) : (
        <>
          {tonight !== null && (
            <Row icon={<Moon />} tone={tonight !== 'loading' && tonight.state !== 'free' ? 'on' : undefined}>
              {tonight === 'loading' ? placeholder : tonightText(tonight)}
            </Row>
          )}
          {plan !== undefined && (
            <Row icon={<Shield />} tone={plan === null ? 'quiet' : undefined}>
              {plan === 'loading' ? placeholder : (plan ?? 'No plan assigned')}
            </Row>
          )}
          <Row icon={<Globe />} tone={listings.length ? undefined : 'quiet'}>
            {listings.length ? `Listed on ${listings.join(', ')}` : 'No listings added'}
          </Row>
        </>
      )}
    </ul>
  );
}
