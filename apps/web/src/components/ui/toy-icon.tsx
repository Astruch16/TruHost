import type { CSSProperties } from 'react';
import { cx } from '../../lib/cx';
import { toyIconSources, type ToyIconName } from '../../lib/toy-icons';

/**
 * One of the 3D toy icons (lib/toy-icons.ts), optionally on a white rounded tile, with motion from styles.css
 * (`.toy-icon`):
 * - `hover` (the default): lifts and tilts when it, or the link, button or `.toy-hover-target` around it, is hovered
 *   or focused.
 * - `empty`: springs in once, then floats gently (empty states).
 * - `none`: still.
 *
 * Reduced motion (the system setting or Settings) turns all of it off. Decorative by default; pass `label` only when the
 * picture carries meaning with no text beside it.
 */
export function ToyIcon({
  name,
  size = 56,
  motion = 'hover',
  tile = true,
  label,
  className,
}: {
  name: ToyIconName;
  /** The picture's size in px; a tile is 1.45× that. */
  size?: number;
  motion?: 'hover' | 'empty' | 'none';
  tile?: boolean;
  label?: string;
  className?: string;
}) {
  const { src, srcSet } = toyIconSources(name);
  return (
    <span
      className={cx('toy-icon', `toy-icon--${motion}`, tile && 'toy-icon--tile', className)}
      style={{ '--toy-size': `${size}px` } as CSSProperties}
      data-toy-icon={name}
    >
      <img
        className="toy-icon__img"
        src={src}
        srcSet={srcSet}
        width={size}
        height={size}
        alt={label ?? ''}
        aria-hidden={label ? undefined : true}
        draggable={false}
        loading="lazy"
        decoding="async"
      />
    </span>
  );
}
