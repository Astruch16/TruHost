import { cx } from '../../lib/cx';
import { ToyIcon } from '../ui/toy-icon';

/** "1 Photo" / "3 Photos" beside the 3D camera (the clean photos' picture). */
export function PhotoCount({ count, className }: { count: number; className?: string }) {
  return (
    <span className={cx('figure inline-flex items-center gap-1 text-xs font-semibold text-ink', className)}>
      <ToyIcon name="empty-states/no-clean-photos" size={18} tile={false} motion="none" />
      {count} {count === 1 ? 'Photo' : 'Photos'}
    </span>
  );
}
