import { ToyIcon } from '../ui/toy-icon';
import type { IllustrationProps } from './defs';

/**
 * No receipts: a blank receipt on a clip. A 3D toy icon (lib/toy-icons.ts) that springs in, then floats; 96px by default.
 */
export function ReceiptsIllustration({ size = 96, className }: IllustrationProps) {
  return (
    <ToyIcon
      name="empty-states/no-receipts"
      size={size}
      motion="empty"
      tile={false}
      label="A blank receipt"
      className={className}
    />
  );
}
