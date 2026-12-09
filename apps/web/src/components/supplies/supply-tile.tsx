import type { ReactNode, Ref } from 'react';
import type { SupplyState } from '@truhost/shared';
import { cx } from '../../lib/cx';

/** The border for each status (the same colours as its bar, in supply-bar.tsx). */
const TONE_RING: Record<SupplyState, string> = {
  OK: 'ring-sky-mid',
  LOW: 'ring-amber-mid',
  OUT: 'ring-rose-mid',
  UNKNOWN: 'ring-line',
};

/**
 * A supply's card in the property's supplies list: white with a soft shadow, like the portal's other cards. Its border,
 * the same width all round, is in its status colour, the same as its bar: blue when stocked, amber when running low,
 * rose when out, grey before its first check. The colour fades across when the status changes. `leaving` fades and shrinks it slightly as it goes off a list. `lit` marks the one a
 * notification led to (lib/spotlight.ts): a blue ring and tint, rippling, that fade back after a moment.
 */
export function SupplyTile({
  tone,
  leaving = false,
  lit = false,
  ref,
  children,
}: {
  tone: SupplyState;
  leaving?: boolean;
  lit?: boolean;
  ref?: Ref<HTMLLIElement>;
  children: ReactNode;
}) {
  return (
    <li
      ref={ref}
      data-tone={tone}
      data-lit={lit || undefined}
      className={cx(
        'relative flex flex-col gap-2.5 overflow-hidden rounded-inner p-4',
        'shadow-[0_1px_2px_rgba(26,29,33,0.04),0_10px_24px_-20px_rgba(26,29,33,0.35)]',
        'transition-[opacity,transform,box-shadow,background-color] duration-500 ease-out',
        lit ? 'animate-spotlight bg-sky-tint/45 ring-2 ring-primary' : cx('bg-surface ring-1', TONE_RING[tone]),
        leaving && 'scale-[0.97] opacity-0',
      )}
    >
      {children}
    </li>
  );
}
