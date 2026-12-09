import type { Property } from '@truhost/shared';
import type { ReactNode } from 'react';
import { formatBps } from '../lib/format';
import { formatTime, propertyFacts } from '../lib/my-properties';
import type { ToyIconName } from '../lib/toy-icons';
import { ToyIcon } from './ui/toy-icon';

/**
 * A property's details for a card that has room for them (the dashboard with one property): a line of its
 * description, then where it is, its layout, stay times, where it's listed, its plan and registration, each with its
 * 3D icon on a small white tile (the same pictures as the property page's Details card; the plan's is the one on the
 * owner's Management Fee card). Only what's been entered is shown. Listings are named, not linked: the card around it
 * is itself a link, so hovering the card lifts the icons together.
 * Each label is a small heading (bold, in ink) over its value in regular weight.
 */
export function PropertyDetails({ property: p, feeRateBps }: { property: Property; feeRateBps: number | null }) {
  const facts = propertyFacts(p);
  const listings = [p.airbnbUrl && 'Airbnb', p.vrboUrl && 'Vrbo', p.bookingComUrl && 'Booking.com'].filter(Boolean);
  const registration = [
    p.provincialRegistrationNumber && `BC ${p.provincialRegistrationNumber}`,
    p.businessLicenceNumber && `Licence ${p.businessLicenceNumber}`,
  ].filter(Boolean);
  const rows: { icon: ToyIconName; label: string; value: ReactNode }[] = [
    {
      icon: 'details/address',
      label: 'Address',
      value: (
        <>
          {[p.addressLine1, p.addressLine2].filter(Boolean).join(', ')}
          <span className="block text-muted">
            {p.city}, {p.province} {p.postalCode}
          </span>
        </>
      ),
    },
    ...(facts.length > 0 ? [{ icon: 'details/layout' as const, label: 'Layout', value: facts.join(' · ') }] : []),
    {
      icon: 'details/check-in-out',
      label: 'Stay times',
      value: `Check-in ${formatTime(p.checkInTime)} · Check-out ${formatTime(p.checkOutTime)}`,
    },
    {
      icon: 'details/listings',
      label: 'Listed on',
      value: listings.length > 0 ? listings.join(' · ') : 'No listings added',
    },
    {
      icon: 'details/cleaner-pay',
      label: 'Management plan',
      value:
        feeRateBps === null
          ? 'No plan in force'
          : feeRateBps === 0
            ? 'Owner-managed (0%)'
            : `${formatBps(feeRateBps)} of gross`,
    },
    ...(registration.length > 0
      ? [{ icon: 'details/str-registration' as const, label: 'Registration', value: registration.join(' · ') }]
      : []),
  ];

  return (
    <div className="flex flex-col gap-4">
      {p.description && <p className="line-clamp-2 text-sm text-pretty text-muted">{p.description}</p>}
      <dl className="grid gap-x-6 gap-y-3.5 @[56rem]/card:grid-cols-2">
        {rows.map(({ icon, label, value }) => (
          <div key={label} className="flex min-w-0 items-start gap-3">
            <ToyIcon name={icon} size={26} className="shrink-0" />
            <div className="min-w-0">
              <dt className="text-sm font-bold text-ink">{label}</dt>
              <dd className="text-sm text-pretty text-ink">{value}</dd>
            </div>
          </div>
        ))}
      </dl>
    </div>
  );
}
