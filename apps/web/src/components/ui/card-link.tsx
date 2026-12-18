import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';

/**
 * The inside of a card's text link (lib/styles.ts: cardLinkStyles): the label, underlined on hover, and an arrow that
 * nudges forward when the link goes somewhere. `arrow={false}` for one that opens something in place (See All on a
 * list that grows where it is).
 */
export function CardLinkLabel({ children, arrow = true }: { children: ReactNode; arrow?: boolean }) {
  return (
    <>
      <span className="link-underline-inner">{children}</span>
      {arrow && <ArrowRight aria-hidden className="size-4" />}
    </>
  );
}
