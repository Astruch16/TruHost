import { useId, useState } from 'react';
import type { Property } from '@truhost/shared';
import { ChevronDown, ExternalLink } from 'lucide-react';
import { cx } from '../../lib/cx';
import { formatCents } from '../../lib/money';
import { formatTime } from '../../lib/my-properties';
import { layoutSummary } from '../../lib/property-values';
import { Detail, Group } from '../property-details-card';
import { AnimatedHeight } from '../ui/animated-height';
import { Card } from '../ui/card';

const LISTINGS = [
  ['airbnbUrl', 'Airbnb'],
  ['vrboUrl', 'Vrbo'],
  ['bookingComUrl', 'Booking.com'],
] as const;

const notSet = <span className="font-normal text-muted">Not set</span>;

/**
 * The property's details as 3D-icon tiles, like the admin's Details card. The address (with a map link) and stay times
 * show up front. "Show all details" opens the rest: the description, layout, listings and licences, and the cleaning
 * fee and cleaner pay when the API sends them (admins only).
 */
export function PropertyDetailsPanel({ property: p }: { property: Property }) {
  const [all, setAll] = useState(false);
  const moreId = useId();
  const address = [p.addressLine1, p.addressLine2, `${p.city}, ${p.province} ${p.postalCode}`].filter(Boolean);
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.join(', '))}`;
  const listings = LISTINGS.filter(([key]) => p[key]);
  const cleaning = p.standardCleaningFeeCents !== undefined || p.defaultCleanerPayCents !== undefined;

  return (
    <Card title="Details">
      <div className="@container flex flex-col">
        <dl className="grid gap-2.5 @md:grid-cols-2">
          <Detail icon="details/address" label="Address" wide>
            {p.addressLine1}
            {p.addressLine2 && `, ${p.addressLine2}`}
            <br />
            <span className="font-normal text-muted">
              {p.city}, {p.province} {p.postalCode}
            </span>
            <br />
            <a
              href={maps}
              target="_blank"
              rel="noreferrer noopener"
              className="mt-1.5 inline-flex items-center gap-1 font-semibold text-sky-deep link-underline"
            >
              Open in Maps <ExternalLink aria-hidden className="size-3.5" />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </Detail>
          <Detail icon="details/check-in-out" label="Check-in / out" wide>
            <span className="figure">
              <span className="font-normal text-muted">In</span> {formatTime(p.checkInTime)}
              <span className="font-normal text-muted"> · Out</span> {formatTime(p.checkOutTime)}
            </span>
          </Detail>
        </dl>
        <AnimatedHeight>
          {all && (
            <div id={moreId} className="flex animate-fade-in flex-col gap-6 pt-6">
              {p.description && <p className="text-sm text-pretty text-ink/80">{p.description}</p>}
              <Group title="The Property">
                <Detail icon="details/layout" label="Layout" wide>
                  {layoutSummary(p) ?? notSet}
                </Detail>
              </Group>
              <Group title="Listings & Licences">
                <Detail icon="details/listings" label="Listings" wide>
                  {listings.length === 0 ? (
                    notSet
                  ) : (
                    <span className="flex flex-wrap gap-x-4 gap-y-1">
                      {listings.map(([key, label]) => (
                        <a
                          key={key}
                          href={p[key]!}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="inline-flex items-center gap-1 font-semibold text-sky-deep link-underline"
                        >
                          {label}
                          <ExternalLink aria-hidden className="size-3.5" />
                          <span className="sr-only"> (opens in a new tab)</span>
                        </a>
                      ))}
                    </span>
                  )}
                </Detail>
                <Detail icon="details/str-registration" label="BC STR registration">
                  {p.provincialRegistrationNumber ?? notSet}
                </Detail>
                <Detail icon="details/business-licence" label="Business licence">
                  {p.businessLicenceNumber ?? notSet}
                </Detail>
              </Group>
              {cleaning && (
                <Group title="Cleaning">
                  {p.standardCleaningFeeCents !== undefined && (
                    <Detail icon="details/cleaning-fee" label="Cleaning fee">
                      <span className="figure">{formatCents(p.standardCleaningFeeCents)}</span>
                      <span className="font-normal text-muted"> charged to guests</span>
                    </Detail>
                  )}
                  {p.defaultCleanerPayCents !== undefined && (
                    <Detail icon="details/cleaner-pay" label="Cleaner pay">
                      <span className="figure">{formatCents(p.defaultCleanerPayCents)}</span>
                      <span className="font-normal text-muted"> per clean</span>
                    </Detail>
                  )}
                </Group>
              )}
            </div>
          )}
        </AnimatedHeight>
        <button
          type="button"
          aria-expanded={all}
          aria-controls={all ? moreId : undefined}
          onClick={() => setAll(!all)}
          className="mt-4 inline-flex items-center gap-1 self-start text-sm font-semibold text-primary link-underline"
        >
          {all ? 'Show fewer details' : 'Show all details'}
          <ChevronDown
            aria-hidden
            className={cx(
              'size-4 transition-transform duration-300 motion-reduce:transition-none',
              all && 'rotate-180',
            )}
          />
        </button>
      </div>
    </Card>
  );
}
