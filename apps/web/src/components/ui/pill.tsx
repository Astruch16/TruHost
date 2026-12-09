import type { ReactNode } from 'react';
import { cx } from '../../lib/cx';
import { pillAccentStyles, pillStyles, type PillLook, type PillTone } from '../../lib/styles';

/**
 * A pill: a label on white, outlined in its tone's colour with the label in the tone's deep shade (no dot). Every
 * status, role and label chip in the portals is one. `pulse` is for what's happening right now (a clean in progress):
 * the outline sends out a slow ring, which stops under reduced motion. Dark for the urgent ("Out") and top-level
 * labels; `glass` on the deep blue; `plain` for a label with no tone (a property's layout).
 */
export function Pill({
  tone = 'neutral',
  size,
  glass = false,
  plain = false,
  pulse = false,
  icon,
  className,
  children,
}: PillLook & {
  tone?: PillTone;
  pulse?: boolean;
  /** Before the label, in the tone's colour (sparkles for "You clean here"). Decorative. */
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span className={cx(pillStyles(tone, { size, glass, plain }), pulse && 'relative', className)}>
      {pulse && (
        <span
          data-pulse
          aria-hidden
          className={cx(
            'pointer-events-none absolute inset-0 rounded-full',
            'motion-safe:animate-[pill-pulse_1.8s_cubic-bezier(0,0,0.2,1)_infinite]',
            pillAccentStyles(tone, glass),
          )}
        />
      )}
      {icon && (
        <span aria-hidden className={cx('-ml-0.5 flex shrink-0 [&>svg]:size-3.5', pillAccentStyles(tone, glass))}>
          {icon}
        </span>
      )}
      {children}
    </span>
  );
}
