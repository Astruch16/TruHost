import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { Pencil, Trash2 } from 'lucide-react';
import { cx } from '../lib/cx';
import { usePrefetchProperty } from '../lib/property-query';
import { TINTS } from '../lib/dashboard-format';
import { formatOccupancy } from '../lib/format';
import { formatCents } from '../lib/money';
import type { ToyIconName } from '../lib/toy-icons';
import { CoverImage } from './cover-image';
import { PropertyScene } from './illustrations/property-scene';
import { Pill } from './ui/pill';
import { Skeleton } from './ui/skeleton';
import { ToyIcon } from './ui/toy-icon';

/** The cover photo, or the drawn scene in its place; both zoom in a touch when the card is hovered. */
const COVER = 'size-full transition-transform duration-300 group-hover:scale-[1.02]';
/** A small white button on the photo (Edit, Delete). */
const ACTION =
  'inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-xs font-semibold text-ink shadow-sm backdrop-blur-sm transition-colors hover:bg-white';

/**
 * A figure on the wide card: once the card is very wide, its icon sits beside the label and number (the occupancy bar
 * runs under both).
 */
const FIGURE =
  '@[60rem]/card:grid @[60rem]/card:grid-cols-[auto_minmax(0,1fr)] @[60rem]/card:content-start @[60rem]/card:items-center @[60rem]/card:gap-x-3';

/** A figure's label: small and quiet on a card in a grid. */
const LABEL = 'text-xs font-bold text-ink';
/** On the wide card it's a heading like its details' (property-details.tsx): a size up, bold, in ink. */
const WIDE_LABEL = '@[34rem]/card:text-sm @[34rem]/card:font-bold @[34rem]/card:text-ink';

/**
 * A figure's 3D icon on the wide card, shown once the card is wide enough for its details: above the label, then
 * beside it when the card is very wide. Decorative: the label says what the figure is.
 */
function FigureIcon({ name }: { name: ToyIconName }) {
  return (
    <ToyIcon
      name={name}
      size={26}
      className="mb-2 hidden @[34rem]/card:inline-grid @[60rem]/card:row-span-2 @[60rem]/card:mb-0"
    />
  );
}

/**
 * Property card with its cover photo (or a drawn cabin in the hills without one), status and the month's figures.
 * Used on the dashboard and the admin properties page (which adds `footer`, more about each property, and the Edit
 * and Delete buttons). `wide` is for a card that has a row to itself (the dashboard with one
 * property): once it's wide enough, the photo sits beside the details, with occupancy as a bar and nights booked too.
 */
export function PropertyCard({
  property,
  index,
  revenueLabel,
  figures,
  onEdit,
  onDelete,
  wide = false,
  details,
  footer,
}: {
  property: {
    id: string;
    name: string;
    /** Second line, e.g. "Chilliwack, BC" or the street address. */
    location: string;
    archived: boolean;
    /** Null while unknown (figures still loading). */
    hasPlan: boolean | null;
    photoUrl: string | null;
  };
  index: number;
  revenueLabel: string;
  /** The month's figures from the reporting module; `'loading'` shows placeholders, null shows dashes. */
  figures: { occupancyBps: number | null; grossCents: number; nightsBooked?: number } | 'loading' | null;
  /** Shows an Edit button on the photo (the properties page). */
  onEdit?: () => void;
  /** Shows a Delete button beside it. */
  onDelete?: () => void;
  wide?: boolean;
  /** The property's details, shown between its name and the figures on a wide card with the room. */
  details?: ReactNode;
  /** Under the figures (the properties page's facts about each property). */
  footer?: ReactNode;
}) {
  const tint = TINTS[index % TINTS.length]!;
  // Its page opens with a cross-fade, its data already on the way from when the pointer or focus arrived.
  const prefetch = usePrefetchProperty(property.id);
  const figure = (value: string) =>
    figures === 'loading' ? <Skeleton className="mt-1 h-6 w-16" /> : <span className="figure">{value}</span>;
  const known = figures && figures !== 'loading' ? figures : null;
  const card = (
    <Link
      to="/admin/properties/$propertyId"
      params={{ propertyId: property.id }}
      viewTransition
      {...prefetch}
      className={cx(
        'group flex h-full flex-col overflow-hidden rounded-inner border border-line bg-surface transition-[border-color,box-shadow] hover:border-ink/25 hover:shadow-sm',
        wide && '@[34rem]/card:flex-row',
      )}
    >
      <div
        className={cx(
          // At least 16:9; when the card is stretched taller (to match a card beside it), the photo takes the extra
          // height rather than leaving a gap above the figures.
          'relative aspect-[16/9] grow overflow-hidden',
          wide &&
            '@[34rem]/card:aspect-auto @[34rem]/card:min-h-56 @[34rem]/card:w-[45%] @[34rem]/card:shrink-0 @[34rem]/card:grow-0',
          tint.bg,
        )}
      >
        <CoverImage
          url={property.photoUrl}
          alt=""
          className={COVER}
          fallback={<PropertyScene index={index} className={COVER} />}
        />
      </div>
      <div
        className={cx('flex flex-col gap-3 p-4', wide && '@[34rem]/card:flex-1 @[34rem]/card:gap-5 @[34rem]/card:p-6')}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className={cx('truncate font-semibold text-ink', wide && '@[34rem]/card:text-xl')}>{property.name}</p>
            <p className="truncate text-sm text-muted">{property.location}</p>
          </div>
          {property.archived ? (
            <Pill tone="neutral">Archived</Pill>
          ) : property.hasPlan === false ? (
            <Pill tone="lavender">No Plan</Pill>
          ) : (
            <Pill tone="sky">Active</Pill>
          )}
        </div>
        {wide && details && <div className="hidden @[34rem]/card:block">{details}</div>}
        <dl
          className={cx(
            'mt-auto grid grid-cols-2 gap-2 text-sm',
            wide && known?.nightsBooked !== undefined && '@[34rem]/card:grid-cols-3 @[34rem]/card:gap-4',
            wide && Boolean(details) && '@[34rem]/card:border-t @[34rem]/card:border-line-soft @[34rem]/card:pt-4',
          )}
        >
          <div className={cx(wide && FIGURE)}>
            {wide && <FigureIcon name="rooms/bedroom" />}
            <dt className={cx(LABEL, wide && WIDE_LABEL)}>Occupancy</dt>
            <dd className={cx('text-lg font-bold text-ink', wide && '@[34rem]/card:text-xl @[60rem]/card:text-2xl')}>
              {figure(known ? formatOccupancy(known.occupancyBps) : '—')}
            </dd>
            {wide && known && known.occupancyBps !== null && (
              // Same figure as a bar, where the card has the room.
              <span
                aria-hidden
                className="mt-2 hidden h-1.5 overflow-hidden rounded-full bg-line-soft @[34rem]/card:block @[60rem]/card:col-span-2"
              >
                <span
                  className="block h-full rounded-full bg-sky-mid"
                  style={{ width: `${Math.min(100, known.occupancyBps / 100)}%` }}
                />
              </span>
            )}
          </div>
          {wide && known?.nightsBooked !== undefined && (
            <div className={cx('hidden @[34rem]/card:block', FIGURE)}>
              <FigureIcon name="empty-states/no-bookings" />
              <dt className={cx(LABEL, WIDE_LABEL)}>Nights booked</dt>
              <dd className="text-lg font-bold text-ink @[34rem]/card:text-xl @[60rem]/card:text-2xl">
                <span className="figure">{known.nightsBooked}</span>
              </dd>
            </div>
          )}
          <div className={cx(wide && FIGURE)}>
            {wide && <FigureIcon name="empty-states/revenue" />}
            <dt className={cx(LABEL, wide && WIDE_LABEL)}>{revenueLabel}</dt>
            <dd className={cx('text-lg font-bold text-ink', wide && '@[34rem]/card:text-xl @[60rem]/card:text-2xl')}>
              {figure(known ? formatCents(known.grossCents) : '—')}
            </dd>
          </div>
        </dl>
        {footer}
      </div>
    </Link>
  );
  // A wide card lays out against its own width, so the container is a wrapper (an element can't query itself).
  if (!onEdit && !onDelete) return wide ? <div className="@container/card h-full">{card}</div> : card;
  // The buttons sit beside the link (not inside it) so each is its own control. With a pointer they show when the
  // card is hovered or one of them has keyboard focus; on a touch screen they are always there.
  return (
    <div className="group/card relative h-full">
      {card}
      <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1.5 transition-opacity sm:opacity-0 sm:group-hover/card:opacity-100 sm:has-[:focus-visible]:opacity-100">
        {onEdit && (
          <button
            type="button"
            onClick={onEdit}
            aria-label={`Edit ${property.name}`}
            className={cx(ACTION, 'hover:text-primary')}
          >
            <Pencil aria-hidden className="size-3.5" /> Edit
          </button>
        )}
        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Delete ${property.name}`}
            className={cx(ACTION, 'hover:text-danger-deep')}
          >
            <Trash2 aria-hidden className="size-3.5" /> Delete
          </button>
        )}
      </div>
    </div>
  );
}
