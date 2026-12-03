import { ToyIcon } from '../ui/toy-icon';
import type { IllustrationProps } from './defs';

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
 * A supply alert in the bell, as a 3D icon on a small white tile (it lifts when the notification is hovered): the
 * running-low picture or the run-out one. Decorative: the alert's title says which.
 */
export function SupplyAlertIcon({ out, size = 32, className }: { out: boolean; size?: number; className?: string }) {
  return (
    <ToyIcon
      name={out ? 'checklist/supply-alert-out' : 'checklist/supply-alert-low'}
      size={size}
      className={className}
    />
  );
}
