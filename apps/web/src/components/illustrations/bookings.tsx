import { ToyIcon } from '../ui/toy-icon';
import type { IllustrationProps } from './defs';

/**
 * No stays: a desk calendar with nothing on it. A 3D toy icon (lib/toy-icons.ts) that springs in, then floats; 96px by default.
 */
export function BookingsIllustration({ size = 96, className }: IllustrationProps) {
  return (
    <ToyIcon
      name="empty-states/no-bookings"
      size={size}
      motion="empty"
      tile={false}
      label="An empty calendar"
      className={className}
    />
  );
}
