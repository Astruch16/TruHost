import type { ToyIconName } from './toy-icons';

/** An expense's receipts, with what the viewer shows above them. */
export interface ReceiptToView {
  /** What was bought (the expense's description). */
  title: string;
  /** The quiet line under it: date, category, vendor, property. Empty parts are left out. */
  details: (string | null | undefined)[];
  /** The amount as the row shows it ("−$18.99" or "$18.99"). */
  amount: string;
  icon: ToyIconName;
  files: { fileId: string; filename?: string | null }[];
  /** Which file to show first. */
  start?: number;
}

/** How a stored file can be shown in place: as a PDF, as a picture, or not at all (HEIC outside Safari, anything else). */
export function receiptPreviewKind(contentType: string): 'pdf' | 'image' | 'none' {
  if (contentType === 'application/pdf') return 'pdf';
  if (['image/jpeg', 'image/png', 'image/webp'].includes(contentType)) return 'image';
  return 'none';
}
