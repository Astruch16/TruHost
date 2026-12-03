import { useEffect, useRef } from 'react';
import { cx } from '../../lib/cx';
import { useSlidingHighlight } from '../../lib/motion';

/**
 * A segmented switch: options on one grey track, the chosen one marked by a white pill with a blue border (no fill)
 * that slides along the track to the new choice, while the labels fade their colour. On a screen too narrow for every
 * option, the track scrolls sideways (no scrollbar) and keeps the chosen one in view. Each option is a toggle button
 * (aria-pressed) in a labelled group. The slide and fades are instant under reduced motion.
 */
export function PillTabs<K extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string;
  options: readonly { key: K; label: string }[];
  value: K;
  onChange: (key: K) => void;
  className?: string;
}) {
  const group = useRef<HTMLDivElement>(null);
  const { style, ready } = useSlidingHighlight(group, value);

  // When the choice changes (not on first paint, so the page never scrolls by itself), bring it into view if the
  // track is scrolled.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    group.current
      ?.querySelector<HTMLElement>(`[data-option="${CSS.escape(value)}"]`)
      ?.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  }, [value]);

  return (
    <div
      ref={group}
      role="group"
      aria-label={label}
      className={cx(
        'relative isolate flex min-w-0 max-w-full overflow-x-auto rounded-full bg-ground p-0.5 ring-1 ring-line-soft',
        '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        className,
      )}
    >
      <span
        aria-hidden
        className={cx(
          'pointer-events-none absolute top-0 left-0 -z-10 rounded-full border border-primary bg-surface shadow-sm',
          ready && 'transition-[transform,width,height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
        )}
        style={style}
      />
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          data-option={o.key}
          aria-pressed={value === o.key}
          onClick={() => onChange(o.key)}
          className={cx(
            'shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors duration-300',
            'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-deep',
            value === o.key ? 'text-primary' : 'text-muted hover:text-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
