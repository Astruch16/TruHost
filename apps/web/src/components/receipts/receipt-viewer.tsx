import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import { useApi } from '../../lib/api-context';
import { queries } from '../../lib/queries';
import { receiptPreviewKind, type ReceiptToView } from '../../lib/receipts';
import { openFile } from '../../lib/upload';
import { ErrorAlert, LoadError } from '../ui/alert';
import { Button } from '../ui/button';
import { Dialog } from '../ui/dialog';
import { Skeleton } from '../ui/skeleton';
import { ToyIcon } from '../ui/toy-icon';

const pagerButton =
  'grid size-8 place-items-center rounded-full text-ink transition-colors hover:bg-sky-tint/60 disabled:opacity-30 disabled:hover:bg-transparent focus-visible:outline-2 focus-visible:outline-sky-deep';

/**
 * An expense's receipt, in place: what was bought (its icon, the date, category, vendor and property, and the amount)
 * above the receipt itself, a PDF page or a photo on a soft panel, rather than a bare file in a new tab. With several
 * receipts, arrows step through them. Open in New Tab gives the browser's own viewer (to zoom, print or save); a file
 * that can't be shown here (a HEIC photo outside Safari) says so and offers the same. Links are fetched when opened
 * and expire after 5 minutes, so Open in New Tab asks for a fresh one.
 */
export function ReceiptViewer({ receipt, onClose }: { receipt: ReceiptToView | null; onClose: () => void }) {
  // The last receipt stays on screen while the dialog closes.
  const [shown, setShown] = useState(receipt);
  const [index, setIndex] = useState(receipt?.start ?? 0);
  if (receipt && receipt !== shown) {
    setShown(receipt);
    setIndex(receipt.start ?? 0);
  }
  return (
    <Dialog open={receipt !== null} onOpenChange={(open) => !open && onClose()} title="Receipt" size="lg">
      {shown && (
        <ReceiptBody receipt={shown} index={index} onIndex={setIndex} open={receipt !== null} onClose={onClose} />
      )}
    </Dialog>
  );
}

function ReceiptBody({
  receipt: r,
  index,
  onIndex,
  open,
  onClose,
}: {
  receipt: ReceiptToView;
  index: number;
  onIndex: (index: number) => void;
  open: boolean;
  onClose: () => void;
}) {
  const api = useApi();
  const file = r.files[Math.min(index, r.files.length - 1)]!;
  const link = useQuery({ ...queries.fileLink(api, file.fileId), enabled: open });
  const [openError, setOpenError] = useState<unknown>(null);
  const kind = link.data ? receiptPreviewKind(link.data.contentType) : null;
  const filename = link.data?.filename ?? file.filename ?? 'Receipt';
  const details = r.details.filter(Boolean).join(' · ');

  return (
    <div className="flex flex-col gap-4">
      <div className="toy-hover-target flex items-center gap-3.5 rounded-inner border border-line-soft bg-ground/60 p-3.5">
        <ToyIcon name={r.icon} size={30} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="leading-snug font-semibold text-ink">{r.title}</p>
          {details && <p className="mt-0.5 text-xs text-muted">{details}</p>}
        </div>
        <p className="figure shrink-0 text-lg font-semibold text-ink">{r.amount}</p>
      </div>

      <div className="flex items-center justify-between gap-3">
        <p className="flex min-w-0 items-center gap-2 text-sm font-medium text-muted">
          <ToyIcon name="empty-states/no-receipts" size={26} tile={false} motion="none" className="shrink-0" />
          <span className="truncate">{filename}</span>
        </p>
        {r.files.length > 1 && (
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              aria-label="Previous receipt"
              disabled={index === 0}
              onClick={() => onIndex(index - 1)}
              className={pagerButton}
            >
              <ChevronLeft aria-hidden className="size-4" />
            </button>
            <span className="figure min-w-12 text-center text-xs font-semibold text-muted">
              {index + 1} of {r.files.length}
            </span>
            <button
              type="button"
              aria-label="Next receipt"
              disabled={index === r.files.length - 1}
              onClick={() => onIndex(index + 1)}
              className={pagerButton}
            >
              <ChevronRight aria-hidden className="size-4" />
            </button>
          </div>
        )}
      </div>

      {link.error ? (
        <LoadError what="the receipt" onRetry={() => void link.refetch()} retrying={link.isFetching} />
      ) : !link.data ? (
        <Skeleton className="h-[min(64dvh,46rem)] rounded-inner" />
      ) : (
        <div
          data-preview={kind}
          className="overflow-hidden rounded-inner border border-line-soft bg-ground shadow-[inset_0_1px_3px_rgba(26,29,33,0.06)]"
        >
          {kind === 'pdf' ? (
            // The browser's PDF viewer pads the page with its own dark backdrop and scrollbar (wider on Windows); the frame
            // is drawn larger than its box and clipped, so only the page shows.
            <div className="relative h-[min(64dvh,46rem)] overflow-hidden bg-white">
              <iframe
                key={link.data.url}
                title={`Receipt: ${filename}`}
                src={`${link.data.url}#toolbar=0&navpanes=0&view=FitH`}
                className="absolute -top-2 -left-2 h-[calc(100%+1rem)] w-[calc(100%+2.25rem)] bg-white"
              />
            </div>
          ) : kind === 'image' ? (
            <div className="grid max-h-[min(64dvh,46rem)] place-items-center overflow-auto p-4">
              <img
                key={link.data.url}
                src={link.data.url}
                alt={`Receipt for ${r.title}`}
                className="max-h-[calc(min(64dvh,46rem)-2rem)] w-auto rounded-control-sm bg-white object-contain shadow-[0_6px_20px_-8px_rgba(13,58,92,0.35)]"
              />
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
              <ToyIcon name="empty-states/no-receipts" size={64} tile={false} motion="none" />
              <div>
                <p className="font-semibold text-ink">This file can’t be shown here.</p>
                <p className="mt-1 text-sm text-muted">Open it in a new tab to see it.</p>
              </div>
            </div>
          )}
        </div>
      )}

      <ErrorAlert error={openError} />
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={() => void openFile(api, file.fileId).catch(setOpenError)}>
          <ExternalLink aria-hidden className="size-4" /> Open in New Tab
        </Button>
        <Button onClick={onClose}>Done</Button>
      </div>
    </div>
  );
}
