import type { ReactNode } from 'react';
import { cx } from '../../lib/cx';

/**
 * A supply's card in a list (the property's supplies, the restock list): white with a soft border and shadow, like
 * the portal's other cards. A strip down its left edge says when the item is running low (amber) or out (rose), and
 * fades away when it's restocked. `leaving` fades and shrinks it slightly as it goes off a list.
 */
export function SupplyTile({
  tone,
  leaving = false,
  children,
}: {
  tone: 'LOW' | 'OUT' | null;
  leaving?: boolean;
  children: ReactNode;
}) {
  return (
    <li
      data-tone={tone ?? undefined}
      className={cx(
        'relative flex flex-col gap-2.5 overflow-hidden rounded-inner bg-surface p-4 pl-5 ring-1 ring-line-soft',
        'shadow-[0_1px_2px_rgba(26,29,33,0.04),0_10px_24px_-20px_rgba(26,29,33,0.35)]',
        'transition-[opacity,transform] duration-300 ease-out',
        leaving && 'scale-[0.97] opacity-0',
      )}
    >
      <span
        aria-hidden
        className={cx(
          'absolute inset-y-0 left-0 w-1 transition-[background-color,opacity] duration-500',
          tone === 'OUT' ? 'bg-rose-mid' : tone === 'LOW' ? 'bg-amber-mid' : 'bg-transparent opacity-0',
        )}
      />
      {children}
    </li>
  );
}
