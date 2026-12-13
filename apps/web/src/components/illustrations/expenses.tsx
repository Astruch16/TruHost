import { ToyIcon } from '../ui/toy-icon';
import type { IllustrationProps } from './defs';

/**
 * No expenses: a closed wallet with its strap done up and a coin beside it. A 3D toy icon (lib/toy-icons.ts) that springs in, then floats; 96px by default.
 */
export function ExpensesIllustration({ size = 96, className }: IllustrationProps) {
  return (
    <ToyIcon
      name="empty-states/no-expenses"
      size={size}
      motion="empty"
      tile={false}
      label="An empty wallet"
      className={className}
    />
  );
}
