import { ToyIcon } from '../ui/toy-icon';

/**
 * A clean to schedule: the 3D sparkles (`status/clean`). On a small white tile at `md` (28px) or `sm` (16px, where
 * room is tight: the dashboard's next-7-days timeline and the calendar and timeline keys); `chip` (20px, no tile) sits
 * inside the month calendar's "Clean" chip. Decorative: the text beside it (or a title) says what it is.
 */
export function CleanMark({ size = 'md', className }: { size?: 'sm' | 'md' | 'chip'; className?: string }) {
  return (
    <ToyIcon
      name="status/clean"
      size={size === 'sm' ? 16 : size === 'chip' ? 20 : 28}
      tile={size !== 'chip'}
      motion={size === 'chip' ? 'none' : 'hover'}
      className={className}
    />
  );
}
