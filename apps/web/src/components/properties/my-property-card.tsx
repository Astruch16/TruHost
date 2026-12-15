import { Link } from '@tanstack/react-router';
import { ArrowRight, Pencil } from 'lucide-react';
import { cx } from '../../lib/cx';
import { usePrefetchProperty } from '../../lib/property-query';
import { TINTS } from '../../lib/dashboard-format';
import { formatTime, propertyFacts, type MyProperty } from '../../lib/my-properties';
import { CoverImage } from '../cover-image';
import { PropertyScene } from '../illustrations/property-scene';
import { Pill } from '../ui/pill';
import { ToyIcon } from '../ui/toy-icon';

/** The cover photo, or the drawn scene in its place; both zoom in a touch when the card is hovered. */
const COVER = 'size-full transition-transform duration-500 group-hover:scale-[1.03]';

/**
 * A property on the owner/cleaner landing page: its cover photo (or a drawn cabin in the hills), role, place, layout and stay
 * times. Opens the owner page or the cleaner page, by the person's role on it.
 */
export function MyPropertyCard({ item, onEdit }: { item: MyProperty; onEdit?: () => void }) {
  const { property: p, role, index } = item;
  const tint = TINTS[index % TINTS.length]!;
  // Its page opens with a cross-fade, its data already on the way from when the pointer or focus arrived.
  const prefetch = usePrefetchProperty(p.id);
  const facts = propertyFacts(p);
  const owner = role === 'OWNER';
  return (
    <div className="relative h-full">
      {/* Edit sits over the photo, outside the link, so it doesn't open the property. */}
      {onEdit && (
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit ${p.name}`}
          className="absolute top-3 right-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-ink shadow-sm backdrop-blur transition-colors hover:bg-white hover:text-primary focus-visible:outline-2 focus-visible:outline-sky-deep"
        >
          <Pencil aria-hidden className="size-3.5" /> Edit
        </button>
      )}
      <Link
        to={owner ? '/properties/$propertyId' : '/cleaner/properties/$propertyId'}
        params={{ propertyId: p.id }}
        viewTransition
        {...prefetch}
        className={cx(
          'group flex h-full flex-col overflow-hidden rounded-card border border-line-soft bg-surface',
          'transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-line hover:shadow-[0_18px_40px_-24px_rgba(26,29,33,0.45)]',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-deep',
        )}
      >
        <div className={cx('relative aspect-[16/10] overflow-hidden', tint.bg)}>
          <CoverImage
            url={p.coverPhoto?.thumbUrl}
            alt=""
            className={COVER}
            fallback={<PropertyScene index={index} className={COVER} />}
          />
          <Pill tone={owner ? 'sky' : 'lavender'} className="absolute top-3 left-3 shadow-sm">
            {owner ? 'You Own This' : 'You Clean Here'}
          </Pill>
        </div>
        <div className="flex flex-1 flex-col gap-3 p-5">
          <div className="min-w-0">
            <h2 className="truncate font-display text-[1.375rem] leading-tight font-semibold tracking-[-0.01em] text-ink">
              {p.name}
            </h2>
            <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted">
              <ToyIcon name="details/address" size={18} tile={false} motion="none" className="shrink-0" />
              <span className="truncate">
                {p.city}, {p.province}
              </span>
            </p>
          </div>
          {facts.length > 0 && (
            <ul aria-label="Layout" className="flex flex-wrap gap-1.5">
              {facts.map((f) => (
                <li key={f}>
                  <Pill plain>{f}</Pill>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-auto flex items-center justify-between gap-3 border-t border-line-soft pt-3 text-sm">
            <span className="flex min-w-0 items-center gap-1.5 text-muted">
              <ToyIcon name="details/check-in-out" size={18} tile={false} motion="none" className="shrink-0" />
              <span className="figure truncate">
                In {formatTime(p.checkInTime)} · Out {formatTime(p.checkOutTime)}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-1 font-semibold text-sky-deep">
              {owner ? 'View' : 'Open'}
              <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5" />
            </span>
          </div>
        </div>
      </Link>
    </div>
  );
}

/** Placeholder while the list loads, the same shape as a card. */
export function MyPropertyCardSkeleton() {
  return (
    <div aria-hidden className="flex flex-col overflow-hidden rounded-card border border-line-soft bg-surface">
      <div className="aspect-[16/10] animate-skeleton bg-line-soft" />
      <div className="flex flex-col gap-3 p-5">
        <div className="h-5 w-2/3 animate-skeleton rounded bg-line-soft" />
        <div className="h-4 w-1/3 animate-skeleton rounded bg-line-soft" />
        <div className="h-6 w-1/2 animate-skeleton rounded-full bg-line-soft" />
      </div>
    </div>
  );
}
