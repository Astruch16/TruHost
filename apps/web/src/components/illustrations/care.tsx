import { ToyIcon } from '../ui/toy-icon';
import type { IllustrationProps } from './defs';

/**
 * No clean photos yet: a camera and a blank photo. A 3D toy icon (lib/toy-icons.ts) that springs in, then floats; 96px by default.
 */
export function CareIllustration({ size = 96, className }: IllustrationProps) {
  return (
    <ToyIcon
      name="empty-states/no-clean-photos"
      size={size}
      motion="empty"
      tile={false}
      label="A camera and a blank photo"
      className={className}
    />
  );
}
