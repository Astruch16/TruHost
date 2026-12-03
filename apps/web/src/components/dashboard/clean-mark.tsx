import { ToyIcon } from '../ui/toy-icon';

/**
 * A clean to schedule: the 3D sparkles (`status/clean`) on a small white tile. `md` (28px) on the month calendar;
 * `sm` (16px) where room is tight: the dashboard's next-7-days timeline and the calendar and timeline keys.
 * Decorative: the text beside it (or a title) says what it is.
 */
export function CleanMark({ size = 'md', className }: { size?: 'sm' | 'md'; className?: string }) {
  return <ToyIcon name="status/clean" size={size === 'sm' ? 16 : 28} className={className} />;
}
