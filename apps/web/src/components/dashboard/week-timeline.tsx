import type { CSSProperties } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { CalendarStay } from '../../lib/calendar';
import { stayLabel } from '../../lib/calendar';
import { propertyColors, propertyColorValue } from '../../lib/cleans';
import { cx } from '../../lib/cx';
import { dayLabel } from '../../lib/dashboard-format';
import { shortDate } from '../../lib/months';
import { sheenStyles } from '../../lib/styles';
import { timelineDays, timelineRow, TIMELINE_DAYS } from '../../lib/timeline';
import { PropertyPhoto } from '../ui/property-photo';
import { CleanMark } from './clean-mark';

/** A bar's height, the gap between lanes, and the room under them for clean markers. */
const BAR_H = 26;
const LANE_GAP = 4;
const MARKS_H = 26;

const weekday = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-CA', { weekday: 'short', timeZone: 'UTC' });

const OWNER_STRIPES =
  'repeating-linear-gradient(135deg, var(--color-lavender-tint) 0 6px, color-mix(in srgb, var(--color-lavender-mid) 22%, var(--color-lavender-tint)) 6px 12px)';

/** A soft shadow in a colour, under a raised pill. */
const glow = (color: string) =>
  `0 3px 8px -2px color-mix(in srgb, ${color} 38%, transparent), 0 1px 2px rgb(16 20 18 / 0.06)`;

/**
 * A bar's look, as on the month calendar: a soft pill raised off the grid, outlined a shade darker, with a shadow in its
 * own colour and a sheen. Guest stays in the property's colour, owner stays striped lavender, blocks dashed and quiet.
 */
function barStyle(stay: CalendarStay, color: string): { className: string; style: CSSProperties } {
  if (stay.kind === 'OWNER_STAY') {
    return {
      className: 'border border-lavender-deep/35 text-lavender-deep',
      style: { background: OWNER_STRIPES, boxShadow: glow('var(--color-lavender-mid)') },
    };
  }
  if (stay.kind === 'BLOCK') return { className: 'border border-dashed border-ink/25 bg-ground text-muted', style: {} };
  return {
    className: 'border text-ink',
    style: {
      background: `color-mix(in srgb, ${color} 22%, var(--color-surface))`,
      borderColor: `color-mix(in srgb, ${color} 55%, transparent)`,
      boxShadow: glow(color),
    },
  };
}

/** A key swatch: a mini pill drawn like the bars. */
function KeySwatch({ style, className }: { style: CSSProperties; className: string }) {
  return (
    <span
      aria-hidden
      className={cx('relative h-3.5 w-7 shrink-0 overflow-hidden rounded-full', className)}
      style={style}
    >
      <span className={sheenStyles} />
    </span>
  );
}

/**
 * Dashboard: the next seven days at a glance. One row per property (its picture in a circle ringed in its colour, beside
 * its name: the cover photo, or the stand-in scene from its property card), a column per day
 * (today circled in the header), each stay as a bar from midday on check-in to midday on check-out. Guest stays are in the
 * property's colour, owner stays striped lavender; a gold marker shows each clean a check-out needs. Narrow, each
 * property's name sits above its row.
 */
export function WeekTimeline({
  start,
  stays,
  properties,
  allProperties,
}: {
  /** Today: the first day shown. */
  start: string;
  stays: CalendarStay[];
  /** The properties shown, one row each. */
  properties: { id: string; name: string }[];
  /** Every property, so each keeps its colour and its stand-in scene whatever the scope. Cover photos come from here. */
  allProperties: { id: string; name: string; coverPhoto?: { thumbUrl: string } | null }[];
}) {
  const days = timelineDays(start);
  const colors = propertyColors(allProperties);
  // The scene is the property's place in the full list, as on its property card.
  const photos = new Map(allProperties.map((p, i) => [p.id, { url: p.coverPhoto?.thumbUrl ?? null, scene: i }]));
  const rows = [...properties]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((p) => ({
      property: p,
      ...timelineRow(
        stays.filter((s) => s.propertyId === p.id),
        start,
      ),
    }));
  const pos = (at: number) => `${(at / TIMELINE_DAYS) * 100}%`;

  return (
    <div className="@container/timeline flex flex-col gap-3">
      {/* Day headers, over the day columns */}
      <div className="grid grid-cols-7 @xl/timeline:grid-cols-[13rem_repeat(7,minmax(0,1fr))]">
        <span className="hidden @xl/timeline:block" />
        {days.map((d, i) => (
          <span key={d} className="flex flex-col items-center gap-0.5 text-center">
            <span className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">{weekday(d)}</span>
            <span
              className={cx(
                'figure grid size-7 place-items-center rounded-full text-sm',
                i === 0
                  ? 'bg-primary font-bold text-white shadow-sm shadow-primary/30'
                  : 'bg-ground font-medium text-ink',
              )}
            >
              {Number(d.slice(8))}
              {i === 0 && <span className="sr-only"> (today)</span>}
            </span>
          </span>
        ))}
      </div>

      <div className="flex flex-col divide-y divide-line-soft">
        {rows.map(({ property, bars, cleans, lanes }) => {
          const color = propertyColorValue(colors.get(property.id));
          const height = lanes * BAR_H + (lanes - 1) * LANE_GAP + MARKS_H + 8;
          return (
            <div
              key={property.id}
              className="grid grid-cols-7 items-center gap-y-1.5 py-2.5 @xl/timeline:grid-cols-[13rem_repeat(7,minmax(0,1fr))]"
            >
              <p className="col-span-7 flex min-w-0 items-center gap-2.5 pr-3 @xl/timeline:col-span-1">
                {/* Its ring sits outside the photo: nudged in so it isn't clipped at the card's edge. */}
                <PropertyPhoto
                  url={photos.get(property.id)?.url}
                  scene={photos.get(property.id)?.scene ?? 0}
                  color={color}
                  className="ml-[3px]"
                />
                <span className="truncate text-sm font-semibold text-ink">{property.name}</span>
              </p>
              <div className="relative col-span-7" style={{ height }}>
                {/* Day columns (today is marked in the header only, so the rows show nothing but stays) */}
                <div aria-hidden className="absolute inset-0 grid grid-cols-7">
                  {days.map((d) => (
                    <span key={d} className="border-l border-line-soft first:border-l-0" />
                  ))}
                </div>
                <ul aria-label={`${property.name}: the next 7 days`} className="contents">
                  {bars.length === 0 && (
                    <li className="absolute inset-x-0 top-1/2 flex -translate-y-1/2 justify-center">
                      <span className="rounded-full bg-surface px-3 py-1 text-xs font-medium text-muted ring-1 ring-line-soft">
                        Free all week
                      </span>
                    </li>
                  )}
                  {bars.map((b) => {
                    const look = barStyle(b.stay, color);
                    // A stay that began before the window, or runs past it, is drawn whole like any other (never cut
                    // flat at the edge): an arrow at that end, and the date the window can't show in its label.
                    const label = [
                      stayLabel(b.stay),
                      b.clippedStart && `since ${shortDate(b.stay.checkInDate)}`,
                      b.clippedEnd && `until ${shortDate(b.stay.checkOutDate)}`,
                    ]
                      .filter(Boolean)
                      .join(' · ');
                    return (
                      <li
                        key={b.stay.id}
                        title={`${stayLabel(b.stay)}, ${dayLabel(b.stay.checkInDate)} to ${dayLabel(b.stay.checkOutDate)}`}
                        className={cx(
                          'absolute flex items-center gap-1 overflow-hidden text-xs font-semibold whitespace-nowrap',
                          look.className,
                          b.clippedStart ? 'rounded-l-md pl-1' : 'rounded-l-full pl-2.5',
                          b.clippedEnd ? 'rounded-r-md pr-1' : 'rounded-r-full pr-2.5',
                        )}
                        style={{
                          ...look.style,
                          left: `calc(${pos(b.from)} + 2px)`,
                          width: `calc(${pos(b.to - b.from)} - 4px)`,
                          top: 4 + b.lane * (BAR_H + LANE_GAP),
                          height: BAR_H,
                        }}
                      >
                        <span aria-hidden className={sheenStyles} />
                        {b.clippedStart && (
                          <ChevronLeft aria-hidden className="relative size-3.5 shrink-0 opacity-70" />
                        )}
                        <span className="relative min-w-0 flex-1 truncate">{label}</span>
                        {b.clippedEnd && <ChevronRight aria-hidden className="relative size-3.5 shrink-0 opacity-70" />}
                        <span className="sr-only">
                          , {dayLabel(b.stay.checkInDate)} to {dayLabel(b.stay.checkOutDate)}
                        </span>
                      </li>
                    );
                  })}
                  {cleans.map((d) => (
                    <li
                      key={`clean-${d}`}
                      title={`Clean, ${dayLabel(days[d]!)}`}
                      className="absolute -translate-x-1/2"
                      style={{ left: pos(d + 0.5), bottom: 2 }}
                    >
                      <CleanMark size="sm" />
                      <span className="sr-only">Clean, {dayLabel(days[d]!)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          );
        })}
      </div>

      {/* Key */}
      <ul
        aria-label="Timeline key"
        className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-semibold text-ink"
      >
        <li className="flex items-center gap-1.5">
          <KeySwatch
            className="border border-sky-mid/55"
            style={{
              background: 'color-mix(in srgb, var(--color-sky-mid) 22%, var(--color-surface))',
              boxShadow: glow('var(--color-sky-mid)'),
            }}
          />
          Guest stay, in the property’s colour
        </li>
        <li className="flex items-center gap-1.5">
          <KeySwatch
            className="border border-lavender-deep/35"
            style={{ background: OWNER_STRIPES, boxShadow: glow('var(--color-lavender-mid)') }}
          />
          Owner stay
        </li>
        <li className="flex items-center gap-1.5">
          <CleanMark size="sm" /> Clean
        </li>
      </ul>
    </div>
  );
}
