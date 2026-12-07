/** How many pages `total` items make at `size` a page (at least one, so an empty list is still "page 1 of 1"). */
export const pageCount = (total: number, size: number) => Math.max(1, Math.ceil(total / size));

/** `page` (1-based) held to the pages there are: a list that shrank never leaves you past its end. */
export const clampPage = (page: number, total: number, size: number) =>
  Math.min(Math.max(1, Math.trunc(page) || 1), pageCount(total, size));

/** The items on `page` (1-based, clamped). */
export function pageSlice<T>(items: readonly T[], page: number, size: number): T[] {
  const at = (clampPage(page, items.length, size) - 1) * size;
  return items.slice(at, at + size);
}

/**
 * The page numbers a pager shows: all of them up to seven; beyond that the first, the last and the ones around the
 * current page, with 'gap' where numbers are left out. Always seven entries when there are more than seven pages, so
 * the pager keeps its width as you step through.
 */
export function pageNumbers(current: number, count: number): (number | 'gap')[] {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i + 1);
  if (current <= 4) return [1, 2, 3, 4, 5, 'gap', count];
  if (current >= count - 3) return [1, 'gap', count - 4, count - 3, count - 2, count - 1, count];
  return [1, 'gap', current - 1, current, current + 1, 'gap', count];
}
