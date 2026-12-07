import { cx } from '../../lib/cx';
import { CoverImage } from '../cover-image';
import { PropertyScene } from '../illustrations/property-scene';

/**
 * A property's picture as a small circle, ringed in the property's colour (lib/cleans.ts `propertyColors`): its
 * cover photo, or with none uploaded the illustrated scene that stands in for it on the property cards. Decorative; the
 * property's name sits beside it.
 */
export function PropertyPhoto({
  url,
  scene,
  color,
  className,
}: {
  /** Card-sized cover photo (signed link), or null for none. */
  url: string | null | undefined;
  /** The property's place in the list of properties: picks its stand-in scene, as on the property cards. */
  scene: number;
  color?: string;
  className?: string;
}) {
  const tone = color ?? 'var(--color-muted)';
  return (
    <span
      aria-hidden
      data-property-photo
      className={cx('relative size-9 shrink-0 overflow-hidden rounded-full bg-ground', className)}
      // A white gap, then the ring, so the colour reads against any photo.
      style={{ boxShadow: `0 0 0 1.5px var(--color-surface), 0 0 0 3px ${tone}` }}
    >
      <CoverImage
        url={url}
        alt=""
        className="absolute inset-0 size-full"
        fallback={<PropertyScene index={scene} className="absolute inset-0 size-full" />}
      />
    </span>
  );
}
