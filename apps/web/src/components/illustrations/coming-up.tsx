import { ToyIcon } from '../ui/toy-icon';
import type { IllustrationProps } from './defs';

/**
 * Nothing coming up: an hourglass. A 3D toy icon (lib/toy-icons.ts) that springs in, then floats; 96px by default.
 */
export function ComingUpIllustration({ size = 96, className }: IllustrationProps) {
  return (
    <ToyIcon
      name="empty-states/nothing-coming-up"
      size={size}
      motion="empty"
      tile={false}
      label="An hourglass"
      className={className}
    />
  );
}
