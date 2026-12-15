import { useEffect, useState, type ReactNode } from 'react';

/** How long a closing dialog stays mounted: its backdrop fades out in 160ms (styles.css, animate-fade-out). */
const CLOSE_MS = 220;

/**
 * Keeps a dialog that's shown only while there's something to show (the report being viewed, the booking being
 * cancelled) mounted for a moment after it closes, with `open` false, so it fades away with its backdrop instead of
 * vanishing and flashing the page behind it. `children` gets the value (the last one while closing) and whether it's
 * open. A new value shows at once.
 */
export function Lingering<T>({
  value,
  children,
}: {
  value: T | null | undefined | false;
  children: (value: T, open: boolean) => ReactNode;
}) {
  const current = value === null || value === undefined || value === false ? null : value;
  const [last, setLast] = useState<T | null>(current);
  // A new value replaces the one kept (set while rendering, so it shows in the same pass).
  if (current !== null && current !== last) setLast(current);
  useEffect(() => {
    if (current !== null || last === null) return;
    const timer = setTimeout(() => setLast(null), CLOSE_MS);
    return () => clearTimeout(timer);
  }, [current, last]);
  const shown = current ?? last;
  return shown === null ? null : children(shown, current !== null);
}
