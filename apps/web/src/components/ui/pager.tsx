import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cx } from '../../lib/cx';
import { pageNumbers } from '../../lib/paging';

/**
 * "‹ 1 2 3 ›": steps through the pages of a list. The current page is the blue one (aria-current); the arrows step
 * one page and are off at either end. With many pages, the numbers in between give way to "…".
 */
export function Pager({
  label,
  page,
  pageCount,
  onChange,
  className,
}: {
  /** What is being paged, for assistive tech ("Damage report pages"). */
  label: string;
  /** 1-based. */
  page: number;
  pageCount: number;
  onChange: (page: number) => void;
  className?: string;
}) {
  const round =
    'figure grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-deep';
  const arrow = cx(round, 'text-muted hover:bg-ground hover:text-ink disabled:pointer-events-none disabled:opacity-35');
  return (
    <nav aria-label={label} className={cx('flex items-center gap-1', className)}>
      <button
        type="button"
        aria-label="Previous page"
        className={arrow}
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        <ChevronLeft aria-hidden className="size-4" />
      </button>
      {pageNumbers(page, pageCount).map((n, i) =>
        n === 'gap' ? (
          // Keyed by where it sits: there can be two.
          <span key={`gap-${i}`} aria-hidden className="grid size-9 shrink-0 place-items-center text-sm text-muted">
            …
          </span>
        ) : (
          <button
            key={n}
            type="button"
            aria-label={`Page ${n}`}
            aria-current={n === page ? 'page' : undefined}
            className={cx(round, n === page ? 'bg-primary text-primary-ink shadow-sm' : 'text-ink hover:bg-ground')}
            onClick={() => onChange(n)}
          >
            {n}
          </button>
        ),
      )}
      <button
        type="button"
        aria-label="Next page"
        className={arrow}
        disabled={page >= pageCount}
        onClick={() => onChange(page + 1)}
      >
        <ChevronRight aria-hidden className="size-4" />
      </button>
    </nav>
  );
}
