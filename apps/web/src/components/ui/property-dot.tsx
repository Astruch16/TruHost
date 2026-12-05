import { cx } from '../../lib/cx';
import { sheenStyles } from '../../lib/styles';

/**
 * A property's dot: a small glossy bead in its colour (lib/cleans.ts `propertyColors`), like the stay dots on the
 * calendar's agenda. Decorative; the property's name sits beside it.
 */
export function PropertyDot({ color, className }: { color: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cx('relative size-3.5 shrink-0 overflow-hidden rounded-full border', className)}
      style={{
        background: color,
        borderColor: `color-mix(in srgb, ${color} 70%, black)`,
        boxShadow: `0 2px 5px -1px color-mix(in srgb, ${color} 55%, transparent)`,
      }}
    >
      <span className={sheenStyles} />
    </span>
  );
}
