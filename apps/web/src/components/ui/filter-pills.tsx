import { useRef } from 'react';
import { cx } from '../../lib/cx';
import { useSlidingHighlight } from '../../lib/motion';

/**
 * A row of outlined filter pills with counts (Open 3, Claims to file 1, …), one chosen. The chosen pill's blue fill
 * slides from the old filter to the new one instead of jumping, and the labels and counts fade their colours with
 * it. The pills are see-through (they sit on a white card), so the fill is seen gliding past the ones in between.
 * Each option is a toggle button (aria-pressed) in a labelled group.
 */
export function FilterPills<K extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string;
  options: readonly { key: K; label: string; count?: number }[];
  value: K;
  onChange: (key: K) => void;
  className?: string;
}) {
  const group = useRef<HTMLDivElement>(null);
  const { style, ready } = useSlidingHighlight(group, value);
  return (
    <div ref={group} role="group" aria-label={label} className={cx('relative isolate flex flex-wrap gap-2', className)}>
      <span
        aria-hidden
        className={cx(
          'pointer-events-none absolute top-0 left-0 -z-10 rounded-full bg-primary',
          ready && 'transition-[transform,width,height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
        )}
        style={style}
      />
      {options.map((o) => {
        const on = value === o.key;
        return (
          <button
            key={o.key}
            type="button"
            data-option={o.key}
            aria-pressed={on}
            onClick={() => onChange(o.key)}
            className={cx(
              'inline-flex min-h-9 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition-colors duration-300',
              on ? 'border-transparent text-primary-ink' : 'border-line text-ink hover:bg-ground',
            )}
          >
            {o.label}
            {o.count !== undefined && (
              <span
                className={cx(
                  'figure rounded-full px-1.5 text-xs font-semibold transition-colors duration-300',
                  on ? 'bg-white/20 text-primary-ink' : 'bg-ground text-muted',
                )}
              >
                {o.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
