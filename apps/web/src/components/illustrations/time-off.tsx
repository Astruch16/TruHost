import { ToyIcon } from '../ui/toy-icon';
import type { IllustrationProps } from './defs';

/**
 * No time off: a beach umbrella over a deck chair. A 3D toy icon (lib/toy-icons.ts) that springs in, then floats; 96px
 * by default.
 */
export function TimeOffIllustration({ size = 96, className }: IllustrationProps) {
  return (
    <ToyIcon
      name="empty-states/time-off"
      size={size}
      motion="empty"
      tile={false}
      label="A beach umbrella over a deck chair"
      className={className}
    />
  );
}
