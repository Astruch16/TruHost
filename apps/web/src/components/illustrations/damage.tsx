import { cx } from '../../lib/cx';
import { ToyIcon } from '../ui/toy-icon';
import type { IllustrationProps } from './defs';
import { IconImage } from './icon-image';

/**
 * Damage: a first-aid kit. A 3D toy icon (lib/toy-icons.ts) that springs in, then floats; 96px by default.
 */
export function DamageIllustration({ size = 96, className }: IllustrationProps) {
  return (
    <ToyIcon
      name="empty-states/damage"
      size={size}
      motion="empty"
      tile={false}
      label="A first-aid kit"
      className={className}
    />
  );
}

/**
 * A damage report in the bell (and the clean checklist's damage step): the cracked frame, small, in the danger colour.
 * Decorative.
 */
export function DamageAlertIcon({ size = 24, className }: { size?: number; className?: string }) {
  return <IconImage path="checklist/damage-alert" size={size} className={cx('text-danger-mid', className)} />;
}
