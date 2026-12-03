import type { ReactNode, Ref } from 'react';
import { cx } from '../../lib/cx';

/**
 * A supply's card in a list (the property's supplies, the restock list): white with a soft border and shadow, like
 * the portal's other cards. A strip down its left edge says when the item is running low (amber) or out (rose), and
 * fades away when it's restocked. `leaving` fades and shrinks it slightly as it goes off a list. `lit` marks the one a
 * notification led to (lib/spotlight.ts): a blue ring and tint, rippling, that fade back after a moment.
 */
export function SupplyTile({
  tone,
  leaving = false,
  lit = false,
  ref,
  children,
}: {
  tone: 'LOW' | 'OUT' | null;
  leaving?: boolean;
  lit?: boolean;
  ref?: Ref<HTMLLIElement>;
  children: ReactNode;
}) {
  return (
    <li
      ref={ref}
      data-tone={tone ?? undefined}
      data-lit={lit || undefined}
      className={cx(
        'relative flex flex-col gap-2.5 overflow-hidden rounded-inner p-4 pl-5',
        'shadow-[0_1px_2px_rgba(26,29,33,0.04),0_10px_24px_-20px_rgba(26,29,33,0.35)]',
        'transition-[opacity,transform,box-shadow,background-color] duration-300 ease-out',
        lit ? 'animate-spotlight bg-sky-tint/45 ring-2 ring-primary' : 'bg-surface ring-1 ring-line-soft',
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
