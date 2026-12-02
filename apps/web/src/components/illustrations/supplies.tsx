import { cx } from '../../lib/cx';
import { ToyIcon } from '../ui/toy-icon';
import type { IllustrationProps } from './defs';
import { IconImage } from './icon-image';

/**
 * Supplies, nothing tracked yet: an open, empty box. A 3D toy icon (lib/toy-icons.ts) that springs in, then floats; 96px by default.
 */
export function SuppliesIllustration({ size = 96, className }: IllustrationProps) {
  return (
    <ToyIcon
      name="empty-states/no-supplies"
      size={size}
      motion="empty"
      tile={false}
      label="An open, empty box"
      className={className}
    />
  );
}

/**
 * A supply alert in the bell: a roll of toilet paper with a gauge, a third full on amber (running low) or empty on
 * rose (run out). Decorative: the alert's title says which.
 */
export function SupplyAlertIcon({ out, size = 24, className }: { out: boolean; size?: number; className?: string }) {
  return (
    <IconImage
      path={out ? 'checklist/supply-alert-out' : 'checklist/supply-alert-low'}
      size={size}
      className={out ? cx('text-danger-mid', className) : className}
    />
  );
}
