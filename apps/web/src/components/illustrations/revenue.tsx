import { ToyIcon } from '../ui/toy-icon';
import type { IllustrationProps } from './defs';

/**
 * Revenue, none yet: a piggy bank. A 3D toy icon (lib/toy-icons.ts) that springs in, then floats; 96px by default.
 */
export function RevenueIllustration({ size = 96, className }: IllustrationProps) {
  return (
    <ToyIcon
      name="empty-states/revenue"
      size={size}
      motion="empty"
      tile={false}
      label="A piggy bank"
      className={className}
    />
  );
}
