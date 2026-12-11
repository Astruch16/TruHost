import type { CSSProperties, HTMLAttributes, ReactNode, TdHTMLAttributes, ThHTMLAttributes } from 'react';
import { cx } from '../../lib/cx';
import { ErrorAlert } from './alert';
import { Skeleton } from './skeleton';

/**
 * Scrolls horizontally on narrow screens instead of squashing columns. The scroller is `relative` so absolutely
 * positioned content (e.g. a screen-reader-only "Actions" header) stays inside it rather than widening the page.
 * Every cell has side padding, and the table reaches that far into its container's padding (`-mx-3`), so text lines
 * up with the content around it while a hovered row's highlight has room either side and rounded ends. Borders are
 * separate (not collapsed) because cells can't be rounded otherwise.
 */
export function Table({ className, children, ...props }: HTMLAttributes<HTMLTableElement>) {
  return (
    <div className="scroll-area relative -mx-3 overflow-x-auto">
      <table
        {...props}
        className={cx(
          'w-full border-separate border-spacing-0 text-left text-sm',
          // The heading's line fades too while the first row is highlighted, as the lines between rows do.
          '[&:has(>tbody>tr[data-interactive]:first-child:hover)>thead>tr>th]:border-transparent',
          '[&:has(>tbody>tr[data-interactive]:first-child:focus-within)>thead>tr>th]:border-transparent',
          className,
        )}
      >
        {children}
      </table>
    </div>
  );
}

export function THead({ children }: { children: ReactNode }) {
  return <thead className="text-xs font-semibold text-muted">{children}</thead>;
}

export function TBody({ children, className }: { children: ReactNode; className?: string }) {
  // Hairlines between rows, drawn on the cells (rows can't have borders when borders are separate).
  return <tbody className={cx('[&>tr+tr>td]:border-t [&>tr+tr>td]:border-line-soft', className)}>{children}</tbody>;
}

export function Tr({
  className,
  interactive,
  outline,
  style,
  ...props
}: HTMLAttributes<HTMLTableRowElement> & {
  /** Hovering or focusing inside the row fills it grey, with rounded ends. */
  interactive?: boolean;
  /**
   * Hovering or focusing inside the row draws a rounded box around it in this colour (a booking in its property's
   * colour), with no fill (styles.css: .row-outline).
   */
  outline?: string;
}) {
  return (
    <tr
      {...props}
      data-interactive={interactive ? '' : undefined}
      style={outline ? ({ ...style, '--row-outline': outline } as CSSProperties) : style}
      className={cx(
        // The highlight is painted on the cells so the row's ends can be rounded. They are rounded only while the row
        // is highlighted: at rest the hairlines between rows (drawn on the cells) run straight to both ends.
        interactive &&
          cx(
            '*:transition-colors hover:*:bg-ground focus-within:*:bg-ground',
            'hover:*:first:rounded-l-xl hover:*:last:rounded-r-xl',
            'focus-within:*:first:rounded-l-xl focus-within:*:last:rounded-r-xl',
            // The hairlines above and below the highlighted row fade out with it, so they don't cut across its fill.
            'hover:*:border-transparent focus-within:*:border-transparent',
            '[&:hover+tr>td]:border-transparent [&:focus-within+tr>td]:border-transparent',
          ),
        outline && 'row-outline',
        className,
      )}
    />
  );
}

export function Th({
  className,
  align,
  strong = false,
  ...props
}: ThHTMLAttributes<HTMLTableCellElement> & {
  align?: 'right' | 'center';
  /** A size up (14px), bold and in ink, instead of the small grey heading. */
  strong?: boolean;
}) {
  return (
    <th
      scope="col"
      {...props}
      className={cx(
        'border-b border-line px-3 py-2.5 whitespace-nowrap transition-colors',
        strong ? 'text-sm font-bold text-ink' : 'font-semibold',
        align === 'right' && 'text-right',
        align === 'center' && 'text-center',
        className,
      )}
    />
  );
}

export function Td({
  className,
  align,
  ...props
}: TdHTMLAttributes<HTMLTableCellElement> & { align?: 'right' | 'center' }) {
  return (
    <td
      {...props}
      className={cx(
        'px-3 py-3 align-middle text-ink',
        align === 'right' && 'text-right',
        align === 'center' && 'text-center',
        className,
      )}
    />
  );
}

/**
 * Loading, error and empty rows for a table body. Render it in place of rows; it returns null once there is data.
 */
export function TableState({
  columns,
  loading,
  error,
  empty,
  emptyMessage = 'Nothing here yet.',
}: {
  columns: number;
  loading: boolean;
  error: unknown;
  empty: boolean;
  emptyMessage?: ReactNode;
}) {
  if (loading) {
    return (
      <>
        {[0, 1, 2].map((i) => (
          <tr key={i} aria-hidden>
            <td colSpan={columns} className="px-3 py-3">
              <Skeleton className="h-5" />
            </td>
          </tr>
        ))}
        <tr className="sr-only">
          <td role="status">Loading</td>
        </tr>
      </>
    );
  }
  if (error) {
    return (
      <tr>
        <td colSpan={columns} className="px-3 py-3">
          <ErrorAlert error={error} />
        </td>
      </tr>
    );
  }
  if (empty) {
    return (
      <tr>
        <td colSpan={columns} className="px-3 py-8 text-center text-muted">
          {emptyMessage}
        </td>
      </tr>
    );
  }
  return null;
}
