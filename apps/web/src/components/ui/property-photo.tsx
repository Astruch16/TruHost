import { cx } from '../../lib/cx';
import { monogram } from '../../lib/dashboard-format';
import { CoverImage } from '../cover-image';

/**
 * A property's cover photo as a small circle, ringed in the property's colour (lib/cleans.ts `propertyColors`). A
 * property with no photo shows its initials on a tint of that colour. Decorative; the property's name sits beside it.
 */
export function PropertyPhoto({
  url,
  name,
  color,
  className,
}: {
  /** Card-sized cover photo (signed link), or null for none. */
  url: string | null | undefined;
  name: string;
  color?: string;
  className?: string;
}) {
  const tone = color ?? 'var(--color-muted)';
  return (
    <span
      aria-hidden
      data-property-photo
      className={cx('relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-full', className)}
      style={{
        background: `color-mix(in srgb, ${tone} 16%, white)`,
        color: `color-mix(in srgb, ${tone} 62%, black)`,
        // A white gap, then the ring, so the colour reads against any photo.
        boxShadow: `0 0 0 1.5px var(--color-surface), 0 0 0 3px ${tone}`,
      }}
    >
      <CoverImage
        url={url}
        alt=""
        className="absolute inset-0 size-full"
        fallback={<span className="text-[0.7rem] font-bold tracking-tight">{monogram(name)}</span>}
      />
    </span>
  );
}
