import PDFDocument from 'pdfkit';
import type { ExpenseCategory } from '../generated/prisma/enums.js';
import { formatCad, formatDate } from '../reporting/format.js';
import { categoryIcon, hankenCovers, iconPath, registerHanken } from '../statements/statement-pdf.js';

/** The app's palette, as the statement PDF uses it. */
const C = {
  navy: '#102a44',
  skyTint: '#dff1ff',
  skyDeep: '#134a73',
  ink: '#1a1d21',
  muted: '#5b6068',
  line: '#e3e4e1',
  ground: '#f6f6f3',
  net: '#2e9e6a',
};

const PAGE = { width: 300 };
/** The paper: a white slip on a soft ground, with a torn (zigzag) bottom edge. Its height follows the content. */
const PAPER = { x: 18, y: 18, width: 264, pad: 20 };
/** The item's description wraps beside its amount. */
const ITEM_WIDTH = PAPER.width - PAPER.pad * 2 - 70;
/** Everything on the slip except the description's lines: the top, the rows, the total, the stamp, the thank-you. */
const FIXED_HEIGHT = 348;
const INNER = { x: PAPER.x + PAPER.pad, width: PAPER.width - PAPER.pad * 2 };

type Doc = PDFKit.PDFDocument;
type Weight = 400 | 500 | 600 | 700;
interface Style {
  size: number;
  color: string;
  weight?: Weight;
  width?: number;
  align?: 'left' | 'right' | 'center';
  spacing?: number;
}

/** Writes text in Hanken Grotesk (Helvetica when Hanken lacks a letter) and returns the y below it. */
function text(doc: Doc, s: string, x: number, y: number, o: Style): number {
  const weight = o.weight ?? 400;
  let shown = s;
  if (hankenCovers(s)) doc.font(`Hanken-${weight}`);
  else {
    doc.font(weight >= 600 ? 'Helvetica-Bold' : 'Helvetica');
    // Helvetica has no U+2212.
    shown = s.replace(/−/g, '-');
  }
  doc
    .fontSize(o.size)
    .fillColor(o.color)
    .text(shown, x, y, { width: o.width, align: o.align ?? 'left', characterSpacing: o.spacing ?? 0, lineGap: 1.5 });
  return doc.y;
}

function dashed(doc: Doc, y: number) {
  doc
    .moveTo(INNER.x, y)
    .lineTo(INNER.x + INNER.width, y)
    .dash(2.5, { space: 2.5 })
    .lineWidth(0.8)
    .strokeColor(C.line)
    .stroke()
    .undash();
}

/** A label on the left and its value on the right; returns the next row's y. */
function row(doc: Doc, label: string, value: string, y: number): number {
  text(doc, label, INNER.x, y, { size: 8.5, color: C.muted });
  text(doc, value, INNER.x, y, { size: 8.5, color: C.ink, weight: 500, width: INNER.width, align: 'right' });
  return y + 15;
}

const caps = (doc: Doc, s: string, x: number, y: number, o: Partial<Style> = {}) =>
  text(doc, s, x, y, { size: 7, color: C.muted, weight: 600, spacing: 1.2, ...o });

/**
 * A one-page stand-in receipt for a seeded expense, so seeded months can be finalized (receipts are required). Laid
 * out like a till slip: the vendor beside the expense category's 3D icon, the date and receipt number, the item and its
 * amount, the total on a tinted band with a Paid stamp, and a thank-you, on a white slip with a torn bottom edge.
 * Marked as a sample so it's never mistaken for a real one.
 */
export function sampleReceiptPdf(e: {
  vendor: string;
  description: string;
  amountCents: number;
  date: string;
  category?: ExpenseCategory | null;
}): Promise<Buffer> {
  // The slip is as tall as its content: measure the description's lines first.
  const measure = new PDFDocument({ size: [PAGE.width, 1000], margin: 0 });
  registerHanken(measure);
  if (hankenCovers(e.description)) measure.font('Hanken-400');
  const descriptionHeight = measure.fontSize(9.5).heightOfString(e.description, { width: ITEM_WIDTH, lineGap: 1.5 });
  const bottom = PAPER.y + FIXED_HEIGHT + descriptionHeight;
  const pageHeight = bottom + 22;

  const doc = new PDFDocument({
    size: [PAGE.width, pageHeight],
    margin: 0,
    info: {
      Title: `${e.vendor} receipt · ${formatDate(e.date)}`,
      Author: 'TruHost dev seed',
      CreationDate: new Date(`${e.date}T12:00:00Z`),
    },
  });
  registerHanken(doc);
  const chunks: Buffer[] = [];
  doc.on('data', (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  // The ground, then the slip: a navy edge on top, torn along the bottom.
  doc.rect(0, 0, PAGE.width, pageHeight).fill(C.ground);
  const tooth = 8;
  doc
    .moveTo(PAPER.x, PAPER.y)
    .lineTo(PAPER.x + PAPER.width, PAPER.y)
    .lineTo(PAPER.x + PAPER.width, bottom);
  for (let x = PAPER.x + PAPER.width, down = true; x > PAPER.x; x -= tooth / 2, down = !down) {
    doc.lineTo(Math.max(PAPER.x, x - tooth / 2), bottom + (down ? tooth / 2 : 0));
  }
  doc.lineTo(PAPER.x, PAPER.y).fill('#ffffff');
  doc.rect(PAPER.x, PAPER.y, PAPER.width, 5).fill(C.navy);

  // The vendor, beside the category's 3D icon.
  let y = PAPER.y + 24;
  doc.image(iconPath(categoryIcon(e.category ?? null)), INNER.x, y - 2, { width: 38, height: 38 });
  const nameX = INNER.x + 48;
  text(doc, e.vendor, nameX, y, { size: 16, color: C.ink, weight: 700, width: INNER.width - 48 });
  caps(doc, 'SALES RECEIPT', nameX, y + 21);
  y += 52;

  dashed(doc, y);
  y += 12;
  const number = `${e.date.replace(/-/g, '').slice(2)}-${String(e.amountCents % 10_000).padStart(4, '0')}`;
  y = row(doc, 'Date', formatDate(e.date), y);
  y = row(doc, 'Receipt no.', number, y);
  y = row(doc, 'Paid by', 'Card', y);
  y += 3;
  dashed(doc, y);
  y += 12;

  // The item.
  caps(doc, 'ITEM', INNER.x, y);
  caps(doc, 'AMOUNT', INNER.x, y, { width: INNER.width, align: 'right' });
  y += 15;
  const amount = formatCad(e.amountCents);
  text(doc, amount, INNER.x, y, { size: 9.5, color: C.ink, weight: 500, width: INNER.width, align: 'right' });
  y = text(doc, e.description, INNER.x, y, { size: 9.5, color: C.ink, width: ITEM_WIDTH }) + 2;
  text(doc, 'Qty 1', INNER.x, y, { size: 7.5, color: C.muted });
  y += 20;

  // The total, on a tinted band.
  doc.roundedRect(INNER.x - 8, y, INNER.width + 16, 38, 8).fill(C.skyTint);
  text(doc, 'Total', INNER.x + 2, y + 12, { size: 10, color: C.skyDeep, weight: 600 });
  text(doc, amount, INNER.x, y + 9, {
    size: 15,
    color: C.skyDeep,
    weight: 700,
    width: INNER.width - 2,
    align: 'right',
  });
  y += 54;

  // The Paid stamp.
  const stamp = { width: 58, height: 20 };
  const stampX = PAPER.x + (PAPER.width - stamp.width) / 2;
  doc.roundedRect(stampX, y, stamp.width, stamp.height, 10).lineWidth(1.2).strokeColor(C.net).stroke();
  caps(doc, 'PAID', stampX, y + 5.5, {
    size: 8,
    color: C.net,
    weight: 700,
    spacing: 1.6,
    width: stamp.width,
    align: 'center',
  });
  y += stamp.height + 18;

  dashed(doc, y);
  y += 14;
  text(doc, `Thank you for shopping with ${e.vendor}.`, INNER.x, y, {
    size: 8.5,
    color: C.ink,
    width: INNER.width,
    align: 'center',
  });
  text(doc, 'Sample receipt from the TruHost dev seed.', INNER.x, bottom - 24, {
    size: 7,
    color: C.muted,
    width: INNER.width,
    align: 'center',
  });

  doc.end();
  return done;
}
