import type { ReactNode } from 'react';
import { ExternalLink, Pencil } from 'lucide-react';
import type { Property } from '@truhost/shared';
import { cx } from '../lib/cx';
import { formatCents } from '../lib/money';
import { layoutSummary } from '../lib/property-values';
import type { ToyIconName } from '../lib/toy-icons';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { ToyIcon } from './ui/toy-icon';

const notSet = <span className="font-normal text-muted">Not set</span>;

/**
 * One detail as a small tile (here and on the owner's Details card): its 3D icon on a little white tile (it lifts when
 * the detail is hovered), a bold label, and the value under it in regular weight. `wide` spans both columns; `action`
 * sits at the tile's right (the plan's Change button).
 */
export function Detail({
  icon,
  label,
  wide = false,
  action,
  children,
}: {
  icon: ToyIconName;
  label: string;
  wide?: boolean;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      className={cx(
        'toy-hover-target flex min-w-0 items-start gap-3 rounded-inner bg-ground/70 p-3.5 ring-1 ring-line-soft',
        wide && '@md:col-span-2',
      )}
    >
      <ToyIcon name={icon} size={26} className="shrink-0" />
      <div className="min-w-0 flex-1">
        <dt className="text-sm font-bold text-ink">{label}</dt>
        <dd className="mt-0.5 text-sm text-pretty break-words text-ink">{children}</dd>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** A titled group of details, two tiles across when the card is wide enough (the address and listings span both). */
export function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h3 className="mb-2.5 text-[0.8125rem] font-bold tracking-[0.08em] text-ink/75 uppercase">{title}</h3>
      <dl className="grid gap-2.5 @md:grid-cols-2">{children}</dl>
    </section>
  );
}

/**
 * A property's details at a glance, with Edit opening the full form: the description as a lead line, then titled
 * groups of tiles (the property and its owner; listings and licences; its management plan, given as `plan`; cleaning,
 * for admins). Anything missing says "Not set".
 */
export function PropertyDetailsCard({
  property: p,
  onEdit,
  plan,
}: {
  property: Property;
  onEdit: () => void;
  /** The management plan's tile (with its Change control), shown in its own group. */
  plan?: ReactNode;
}) {
  const listings = [
    { name: 'Airbnb', url: p.airbnbUrl },
    { name: 'VRBO', url: p.vrboUrl },
    { name: 'Booking.com', url: p.bookingComUrl },
  ].flatMap((l) => (l.url ? [{ name: l.name, url: l.url }] : []));
  const cleaning = p.standardCleaningFeeCents !== undefined || p.defaultCleanerPayCents !== undefined;

  return (
    <Card
      title="Details"
      actions={
        <Button size="sm" onClick={onEdit}>
          <Pencil aria-hidden className="size-4" /> Edit Details
        </Button>
      }
    >
      <div className="@container flex flex-col gap-6">
        {p.description && <p className="text-sm text-pretty text-ink/80">{p.description}</p>}
        <Group title="The Property">
          <Detail icon="details/address" label="Address" wide>
            {p.addressLine1}
            {p.addressLine2 && `, ${p.addressLine2}`}
            <br />
            <span className="font-normal text-muted">
              {p.city}, {p.province} {p.postalCode}
            </span>
          </Detail>
          <Detail icon="details/layout" label="Layout">
            {layoutSummary(p) ?? notSet}
          </Detail>
          <Detail icon="details/check-in-out" label="Check-in / out">
            <span className="figure">
              <span className="font-normal text-muted">In</span> {p.checkInTime}
              <span className="font-normal text-muted"> · Out</span> {p.checkOutTime}
            </span>
          </Detail>
          {p.ownerName !== undefined && (
            <Detail icon="rooms/entry" label="Owner" wide>
              {p.ownerName ?? notSet}
            </Detail>
          )}
        </Group>
        <Group title="Listings & Licences">
          <Detail icon="details/listings" label="Listings" wide>
            {listings.length === 0 ? (
              notSet
            ) : (
              <span className="flex flex-wrap gap-x-4 gap-y-1">
                {listings.map(({ name, url }) => (
                  <a
                    key={name}
                    href={url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-1 font-semibold text-sky-deep link-underline"
                  >
                    {name}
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
        {plan && <Group title="Management">{plan}</Group>}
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
    </Card>
  );
}
