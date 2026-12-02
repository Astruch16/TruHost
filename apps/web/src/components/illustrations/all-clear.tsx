import { ToyIcon } from '../ui/toy-icon';
import type { IllustrationProps } from './defs';

/**
 * All clear: a round badge with a check mark and a sparkle. A 3D toy icon (lib/toy-icons.ts) that springs in, then floats; 96px by default.
 */
export function AllClearIllustration({ size = 96, className }: IllustrationProps) {
  return (
    <ToyIcon
      name="empty-states/all-clear"
      size={size}
      motion="empty"
      tile={false}
      label="A badge with a check mark"
      className={className}
    />
  );
}
