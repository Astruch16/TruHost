import { useRef } from 'react';
import { DAMAGE_SEVERITY_LABELS, DAMAGE_STATUS_LABELS, type DamageReport } from '@truhost/shared';
import { ArrowRight, Camera } from 'lucide-react';
import { cx } from '../../lib/cx';
import { claimNote, DAMAGE_PAGE_SIZE, SEVERITY_TONE, STATUS_TONE } from '../../lib/damage';
import { shortDate } from '../../lib/months';
import { prefersReducedMotion } from '../../lib/motion';
import { clampPage, pageCount, pageSlice } from '../../lib/paging';
import { DamageAlertIcon } from '../illustrations/damage';
import { Pager } from '../ui/pager';
import { Pill } from '../ui/pill';

const NOTE_TONE = { urgent: 'text-danger-deep', open: 'text-amber-deep', quiet: 'text-muted' } as const;

/**
 * Damage reports as photo cards, four across and three deep on a wide screen (three, two, then one across as it
 * narrows): the cover photo with how many there are, where the report stands and how bad, what and where, when it was
 * found and after which stay, and how long is left to claim. Each opens the report. More than twelve are split into
 * pages, stepped through below the grid; turning the page brings the top of the grid back into view when it has
 * scrolled off.
 */
export function DamageGrid({
  items,
  today,
  showProperty,
  page,
  onPage,
  onOpen,
}: {
  items: DamageReport[];
  today: string;
  showProperty: boolean;
  /** 1-based; held to the pages there are. */
  page: number;
  onPage: (page: number) => void;
  onOpen: (id: string) => void;
}) {
  const pages = pageCount(items.length, DAMAGE_PAGE_SIZE);
  const current = clampPage(page, items.length, DAMAGE_PAGE_SIZE);
  const shown = pageSlice(items, current, DAMAGE_PAGE_SIZE);
  const first = (current - 1) * DAMAGE_PAGE_SIZE + 1;
  const top = useRef<HTMLDivElement>(null);
  const turn = (next: number) => {
    onPage(next);
    // The pager sits under the cards: start the new page from its first row, not wherever the last one ended.
    const el = top.current;
    if (el && el.getBoundingClientRect().top < 0) {
      el.scrollIntoView?.({ block: 'start', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    }
  };
  return (
    <div ref={top} className="flex scroll-mt-20 flex-col gap-5">
      <ul
        aria-label="Damage reports"
        className="grid auto-rows-fr grid-cols-1 gap-4 @lg/content:grid-cols-2 @4xl/content:grid-cols-3 @6xl/content:grid-cols-4"
      >
        {shown.map((r) => {
          const note = claimNote(r, today);
          const stay = r.booking
            ? `${r.booking.guestName ?? 'Stay'} ${shortDate(r.booking.checkInDate)}–${shortDate(r.booking.checkOutDate)}`
            : null;
          return (
            // Keyed by report, so a card that stays through a filter change stays put; only new ones fade in.
            <li key={r.id} className="flex min-w-0 animate-fade-in">
              <button
                type="button"
                onClick={() => onOpen(r.id)}
                className={cx(
                  'group flex w-full min-w-0 flex-col overflow-hidden rounded-inner border border-line-soft bg-surface text-left',
                  'transition-[border-color,box-shadow,translate] duration-200 hover:-translate-y-0.5 hover:border-line hover:shadow-[0_10px_24px_-16px_rgb(23_63_58/0.55)]',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-deep',
                )}
              >
                <span className="relative block aspect-[16/9] w-full shrink-0 overflow-hidden bg-ground">
                  {r.coverThumbUrl ? (
                    <img
                      src={r.coverThumbUrl}
                      alt=""
                      loading="lazy"
                      className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <span className="grid size-full place-items-center">
                      <DamageAlertIcon size={36} />
                    </span>
                  )}
                  {r.photoCount > 0 && (
                    <span className="figure absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-full bg-ink/75 px-2 py-0.5 text-xs font-semibold text-white">
                      <Camera aria-hidden className="size-3.5" /> {r.photoCount}
                      <span className="sr-only"> photo{r.photoCount === 1 ? '' : 's'}</span>
                    </span>
                  )}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-2 p-3.5">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <Pill tone={STATUS_TONE[r.status]} outline>
                      {DAMAGE_STATUS_LABELS[r.status]}
                    </Pill>
                    <Pill tone={SEVERITY_TONE[r.severity]} outline>
                      {DAMAGE_SEVERITY_LABELS[r.severity]}
                    </Pill>
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-ink">{r.title}</span>
                    <span className="block truncate text-sm text-muted">
                      {[showProperty ? r.property.name : null, r.room?.displayName].filter(Boolean).join(' · ') ||
                        'No room chosen'}
                    </span>
                    <span className="block truncate text-sm text-muted">
                      {[`Found ${shortDate(r.discoveredOn)}`, stay].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <span className="mt-auto flex items-center justify-between gap-2 border-t border-line-soft pt-2.5 text-xs font-semibold">
                    <span className={cx('truncate', NOTE_TONE[note.tone])}>{note.label}</span>
                    <ArrowRight
                      aria-hidden
                      className="size-4 shrink-0 text-muted transition-[color,translate] duration-200 group-hover:translate-x-0.5 group-hover:text-primary"
                    />
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {pages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p aria-live="polite" className="figure text-sm text-muted">
            Showing{' '}
            <strong className="font-semibold text-ink">
              {shown.length > 1 ? `${first}–${first + shown.length - 1}` : first}
            </strong>{' '}
            of <strong className="font-semibold text-ink">{items.length}</strong>
          </p>
          <Pager label="Damage report pages" page={current} pageCount={pages} onChange={turn} />
        </div>
      )}
    </div>
  );
}
