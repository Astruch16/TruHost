import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';
import { categoryName, formatBps, formatCad, formatDate, formatDay } from '../reporting/format.js';
import { channelName, monthName, type StatementLine, type StatementTotals } from '../reporting/statement.js';

/**
 * The owner statement as a PDF, drawn with PDFKit (no headless browser in the API container). It prints exactly the
 * lines and totals it is given (reporting/statement.ts computes them); nothing is calculated here, and the breakdown
 * bar's widths are only proportions of those totals. Letter size, built to fit a typical month on one page; longer
 * months flow onto more pages, each with a slim header and the table headings repeated.
 *
 * Branded like the app: the TruHost logo on the navy band (assets/brand, rendered from packages/brand's night logo),
 * the app's Hanken Grotesk, its 3D icons (assets/icons, from the web app's set) and its booking-channel colours.
 */
export interface StatementDocument {
  statementId: string;
  status: 'DRAFT' | 'FINALIZED' | 'RELEASED';
  property: { name: string; address: string[] };
  owners: string[];
  /** "YYYY-MM". */
  month: string;
  plan: { name: string; managementFeeBps: number } | null;
  totals: StatementTotals;
  lines: StatementLine[];
  released: { on: string; paymentReference: string | null } | null;
  /** Where owners write with questions (CONTACT_EMAIL), printed in the footer. */
  contactEmail: string;
  generatedAt: Date;
}

type Channel = NonNullable<StatementLine['channel']>;
type Category = NonNullable<StatementLine['category']>;

/** The app's palette (packages/brand/src/theme.css). */
const C = {
  navy: '#102a44',
  navyMuted: '#b3c5d8',
  sky: '#7cc8ff',
  skyTint: '#dff1ff',
  skyDeep: '#134a73',
  primary: '#1f78bd',
  ink: '#1a1d21',
  muted: '#5b6068',
  line: '#e3e4e1',
  lineSoft: '#eeeeeb',
  ground: '#f6f6f3',
  net: '#2e9e6a',
  lavender: '#7363b8',
  blueLight: '#9fb0c6',
  amberMid: '#d9ae3c',
  amberTint: '#fbeecb',
  amberDeep: '#6f4c0e',
  dangerLight: '#e27a6e',
};

/** Booking channels in the calendar's colours: Airbnb rose, Vrbo slate blue, Booking.com gold, Direct sky. */
const CHANNEL_TONE: Record<Channel, { fill: string; ink: string }> = {
  AIRBNB: { fill: '#fbe2ea', ink: '#8b2350' },
  VRBO: { fill: '#e3e8ef', ink: '#2c3a4e' },
  BOOKING_COM: { fill: C.amberTint, ink: C.amberDeep },
  DIRECT: { fill: C.skyTint, ink: C.skyDeep },
  OTHER: { fill: C.ground, ink: C.muted },
};

const PAGE = { width: 612, height: 792, margin: 44 };
const CONTENT = PAGE.width - PAGE.margin * 2;
const FOOTER_TOP = PAGE.height - 58;

// ── Assets ──

const asset = (path: string) => fileURLToPath(new URL(`../../assets/${path}`, import.meta.url));
/** The night logo, cropped to its edges (855 × 338 px). */
const LOGO = { path: asset('brand/truhost-logo-night.png'), ratio: 855 / 338 };

type Icon =
  | 'revenue'
  | 'fee'
  | 'expenses'
  | 'owner-stay-cleaning'
  | 'adjustments'
  | 'stays'
  | 'owner-stays'
  | `category-${string}`;
const CATEGORY_ICONS = new Set<Category>([
  'SUPPLIES',
  'REPAIRS_MAINTENANCE',
  'FURNISHINGS',
  'UTILITIES',
  'INTERNET',
  'SUBSCRIPTIONS',
  'LICENSING_PERMITS',
  'INSURANCE',
  'STRATA',
]);
/** The 3D icon for an expense category, as the web app shows it (lib/toy-icons.ts); the receipt for the rest. */
export const categoryIcon = (c: Category | null): Icon =>
  c && CATEGORY_ICONS.has(c) ? `category-${c.toLowerCase().replace(/_/g, '-')}` : 'expenses';
export const iconPath = (name: Icon) => asset(`icons/${name}.png`);

const require = createRequire(import.meta.url);
type Weight = 400 | 500 | 600 | 700;
const WEIGHTS: Weight[] = [400, 500, 600, 700];
let fonts: Map<Weight, Buffer> | undefined;
/** Hanken Grotesk's Latin files (@fontsource/hanken-grotesk), read once. */
function hanken(): Map<Weight, Buffer> {
  fonts ??= new Map(
    WEIGHTS.map((w) => [
      w,
      readFileSync(require.resolve(`@fontsource/hanken-grotesk/files/hanken-grotesk-latin-${w}-normal.woff`)),
    ]),
  );
  return fonts;
}

/** Registers Hanken Grotesk on a document as `Hanken-400` … `Hanken-700`. */
export function registerHanken(doc: PDFKit.PDFDocument): void {
  for (const [w, file] of hanken()) doc.registerFont(`Hanken-${w}`, file);
}

/** The code points those files cover (the package's unicode.json); text with others falls back to Helvetica. */
const LATIN: [number, number][] = (require('@fontsource/hanken-grotesk/unicode.json') as { latin: string }).latin
  .split(',')
  .map((range) => {
    const [from, to] = range.replace('U+', '').split('-') as [string, string?];
    return [parseInt(from, 16), parseInt(to ?? from, 16)];
  });
export const hankenCovers = (text: string) =>
  [...text].every((ch) => {
    const cp = ch.codePointAt(0)!;
    return LATIN.some(([a, b]) => cp >= a && cp <= b);
  });

// ── Text ──

type Doc = PDFKit.PDFDocument;
interface TextStyle {
  size: number;
  color: string;
  weight?: Weight;
  width?: number;
  align?: 'left' | 'right' | 'center';
  spacing?: number;
  /** One line, cut with an ellipsis if it's too long (needs a width). */
  oneLine?: boolean;
}

/** Sets the font for a piece of text: Hanken Grotesk, or Helvetica when the text has letters Hanken's file lacks. */
function useFont(doc: Doc, text: string, weight: Weight, size: number): string {
  if (hankenCovers(text)) {
    doc.font(`Hanken-${weight}`).fontSize(size);
    return text;
  }
  doc.font(weight >= 600 ? 'Helvetica-Bold' : 'Helvetica').fontSize(size);
  // The standard fonts have no U+2212.
  return text.replace(/−/g, '-');
}

/** Writes text and returns the y below it. */
function write(doc: Doc, text: string, x: number, y: number, s: TextStyle): number {
  const shown = useFont(doc, text, s.weight ?? 400, s.size);
  doc.fillColor(s.color).text(shown, x, y, {
    width: s.width,
    align: s.align ?? 'left',
    characterSpacing: s.spacing ?? 0,
    // PDFKit cuts with an ellipsis only at a height limit: one line's worth.
    height: s.oneLine ? s.size * 1.3 : undefined,
    ellipsis: s.oneLine ? true : undefined,
  });
  return doc.y;
}

function widthOf(doc: Doc, text: string, weight: Weight, size: number): number {
  return doc.widthOfString(useFont(doc, text, weight, size));
}

/** A small capitals label: "PROPERTY", "NET REVENUE". */
const label = (doc: Doc, text: string, x: number, y: number, color: string, o: Partial<TextStyle> = {}) =>
  write(doc, text.toUpperCase(), x, y, { size: 6.5, weight: 700, color, spacing: 1.1, ...o });

const money = formatCad;

/** "Sep 28 – Oct 3, 2026" for stays (years shown once, at the end). */
const stayDates = (from: string, to: string) => `${formatDay(from)} – ${formatDate(to)}`;

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

/** "Sep 1 – Sep 30, 2026". */
function period(month: string): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${formatDay(`${month}-01`)} – ${formatDate(`${month}-${String(lastDay).padStart(2, '0')}`)}`;
}

// ── Document ──

interface Ctx {
  doc: Doc;
  d: StatementDocument;
}

export function renderStatementPdf(d: StatementDocument): Promise<Buffer> {
  const doc = new PDFDocument({
    size: 'LETTER',
    margins: { top: PAGE.margin, bottom: 8, left: PAGE.margin, right: PAGE.margin },
    bufferPages: true,
    info: {
      Title: `${d.property.name} · Owner statement · ${monthName(d.month)}`,
      Author: 'TruHost',
      Subject: 'Owner statement',
      CreationDate: d.generatedAt,
    },
  });
  registerHanken(doc);
  const chunks: Buffer[] = [];
  doc.on('data', (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
  const ctx: Ctx = { doc, d };

  let y = header(ctx);
  y = details(ctx, y);
  y = summary(ctx, y + 14);
  y = breakdown(ctx, y);

  const t = d.totals;
  const stays = d.lines.filter((l) => l.kind === 'STAY');
  const cleanings = d.lines.filter((l) => l.kind === 'OWNER_STAY_CLEANING');
  const expenses = d.lines.filter((l) => l.kind === 'EXPENSE');
  const adjustments = d.lines.filter((l) => l.kind === 'ADJUSTMENT');
  const monthOnly = monthName(d.month).split(' ')[0];

  y = table(ctx, y + 20, {
    title: 'Stays',
    icon: 'stays',
    subtitle: stays.length ? `${plural(stays.length, 'stay')} · ${plural(t.nightsBooked, 'night')} booked` : '',
    total: money(t.grossCents),
    columns: [
      { label: 'Dates', width: 150 },
      { label: 'Channel', width: 120 },
      { label: 'Nights', width: 104 },
      { label: 'Your share', width: CONTENT - 374, align: 'right' },
    ],
    rows: stays.map((l) => [
      { text: stayDates(l.date, l.endDate!) },
      {
        text: l.channel ? channelName(l.channel) : '',
        pill: l.channel ? CHANNEL_TONE[l.channel] : undefined,
        note: l.cancelled ? 'Cancelled, paid out' : undefined,
      },
      {
        text: l.cancelled ? '—' : l.nights === l.totalNights ? `${l.nights}` : `${l.nights} of ${l.totalNights}`,
        note: !l.cancelled && l.nights !== l.totalNights ? `in ${monthOnly}` : undefined,
      },
      {
        text: money(l.amountCents),
        bold: true,
        note: l.payoutPending
          ? 'Payout not received'
          : !l.cancelled && l.nights !== l.totalNights && l.stayGrossCents !== null
            ? `of ${money(l.stayGrossCents)} for the stay`
            : undefined,
      },
    ]),
    empty: 'No guest stays this month.',
  });

  if (cleanings.length > 0) {
    y = table(ctx, y + 16, {
      title: 'Owner stays',
      icon: 'owner-stays',
      subtitle: plural(cleanings.length, 'stay'),
      total: money(-t.ownerStayCleaningCents),
      columns: [
        { label: 'Dates', width: 150 },
        { label: 'Charge', width: 224 },
        { label: 'Amount', width: CONTENT - 374, align: 'right' },
      ],
      rows: cleanings.map((l) => [
        { text: stayDates(l.date, l.endDate!) },
        { text: 'Cleaning after your stay', note: 'Standard cleaning fee' },
        { text: money(l.amountCents), bold: true },
      ]),
      empty: '',
    });
  }

  y = table(ctx, y + 16, {
    title: 'Expenses',
    icon: 'expenses',
    subtitle: expenses.length ? `${plural(expenses.length, 'purchase')}, with receipts` : '',
    total: money(-t.expensesCents),
    columns: [
      { label: 'Date', width: 84 },
      { label: 'Description', width: 190 },
      { label: 'Category', width: 130 },
      { label: 'Amount', width: CONTENT - 404, align: 'right' },
    ],
    rows: expenses.map((l) => [
      { text: formatDate(l.date) },
      { text: l.description, note: l.detail ?? undefined },
      { text: l.category ? categoryName(l.category) : '', icon: categoryIcon(l.category) },
      { text: money(l.amountCents), bold: true },
    ]),
    empty: 'No expenses this month.',
  });

  if (adjustments.length > 0) {
    table(ctx, y + 16, {
      title: 'Adjustments',
      icon: 'adjustments',
      subtitle: 'Corrections to earlier months',
      total: money(t.adjustmentsCents),
      columns: [
        { label: 'Date', width: 84 },
        { label: 'Reason', width: 320 },
        { label: 'Amount', width: CONTENT - 404, align: 'right' },
      ],
      rows: adjustments.map((l) => [
        { text: formatDate(l.date) },
        { text: l.description, note: l.detail ?? undefined },
        { text: money(l.amountCents), bold: true },
      ]),
      empty: '',
    });
  }

  footers(ctx);
  doc.end();
  return done;
}

const icon = (doc: Doc, name: Icon, x: number, y: number, size: number) =>
  doc.image(iconPath(name), x, y, { width: size, height: size });

/** Soft sky circles in a navy panel, clipped to it: the band's and the net card's depth. */
function glow(doc: Doc, clip: () => void, circles: [number, number, number][]) {
  doc.save();
  clip();
  doc.clip();
  for (const [cx, cy, r] of circles) doc.circle(cx, cy, r).fillOpacity(0.07).fill(C.sky);
  doc.restore();
  doc.fillOpacity(1);
}

/** The brand's sky running into the primary blue, under a navy band. */
function strip(doc: Doc, y: number, h: number) {
  const g = doc.linearGradient(0, 0, PAGE.width, 0);
  g.stop(0, C.sky).stop(1, C.primary);
  doc.rect(0, y, PAGE.width, h).fill(g);
}

function header({ doc, d }: Ctx): number {
  const h = 96;
  doc.rect(0, 0, PAGE.width, h).fill(C.navy);
  glow(doc, () => doc.rect(0, 0, PAGE.width, h), [
    [PAGE.width - 30, -40, 130],
    [PAGE.width - 200, h + 40, 80],
  ]);
  const logoH = 52;
  doc.image(LOGO.path, PAGE.margin - 4, (h - logoH) / 2, { height: logoH, width: logoH * LOGO.ratio });

  label(doc, 'Owner statement', PAGE.margin, 23, C.sky, { width: CONTENT, align: 'right', size: 7.5, spacing: 1.8 });
  write(doc, monthName(d.month), PAGE.margin, 34, {
    size: 26,
    weight: 700,
    color: '#ffffff',
    width: CONTENT,
    align: 'right',
  });
  write(doc, period(d.month), PAGE.margin, 66, { size: 9.5, color: C.navyMuted, width: CONTENT, align: 'right' });
  strip(doc, h, 4);

  let y = h + 4;
  if (d.status !== 'RELEASED') {
    doc.rect(0, y, PAGE.width, 24).fill(C.amberTint);
    const note =
      d.status === 'DRAFT'
        ? 'PREVIEW · Draft: figures can still change until this statement is finalized.'
        : 'PREVIEW · Finalized, not yet released to the owner.';
    write(doc, note, PAGE.margin, y + 7.5, { size: 8, weight: 600, color: C.amberDeep, width: CONTENT, oneLine: true });
    y += 24;
  }
  return y + 16;
}

/** Property, owner and payment, in a bordered card with three cells. */
function details({ doc, d }: Ctx, top: number): number {
  const pad = 12;
  const cell = CONTENT / 3;
  const inner = cell - pad * 2;
  const block = (i: number, title: string, lines: { text: string; strong?: boolean }[]) => {
    const x = PAGE.margin + cell * i + pad;
    label(doc, title, x, top + pad, C.skyDeep, { width: inner });
    let y = top + pad + 13;
    for (const l of lines) {
      y = write(doc, l.text, x, y, {
        size: l.strong ? 11 : 8.5,
        weight: l.strong ? 600 : 400,
        color: l.strong ? C.ink : C.muted,
        width: inner,
      });
      y += l.strong ? 2 : 1;
    }
    return y;
  };
  const bottom = Math.max(
    block(0, 'Property', [{ text: d.property.name, strong: true }, ...d.property.address.map((text) => ({ text }))]),
    block(
      1,
      d.owners.length > 1 ? 'Owners' : 'Owner',
      (d.owners.length ? d.owners : ['—']).map((text) => ({ text, strong: d.owners.length > 0 })),
    ),
    block(2, 'Payment', [
      { text: d.released ? `Paid ${formatDate(d.released.on)}` : 'Not paid yet', strong: true },
      ...(d.released?.paymentReference ? [{ text: `Ref. ${d.released.paymentReference}` }] : []),
      { text: d.plan ? `${d.plan.name} · ${formatBps(d.plan.managementFeeBps)} of gross revenue` : 'No plan' },
    ]),
  );
  const h = bottom - top + pad - 2;
  doc.roundedRect(PAGE.margin, top, CONTENT, h, 12).lineWidth(0.75).stroke(C.line);
  for (const i of [1, 2]) {
    doc
      .moveTo(PAGE.margin + cell * i, top + 12)
      .lineTo(PAGE.margin + cell * i, top + h - 12)
      .lineWidth(0.75)
      .stroke(C.lineSoft);
  }
  return top + h;
}

/** The month's figures with their icons, beside the net on navy. */
function summary({ doc, d }: Ctx, top: number): number {
  const t = d.totals;
  const rows: { icon: Icon; label: string; note: string; value: string }[] = [
    {
      icon: 'revenue',
      label: 'Gross Revenue',
      note: `Payouts less guest cleaning fees · ${plural(t.nightsBooked, 'night')} booked`,
      value: money(t.grossCents),
    },
    {
      icon: 'fee',
      label: d.plan ? `${d.plan.name} Fee` : 'Management Fee',
      note: t.managementFeeBps !== null ? `${formatBps(t.managementFeeBps)} of gross revenue` : 'No plan in force',
      value: money(-t.managementFeeCents),
    },
    {
      icon: 'expenses',
      label: 'Expenses',
      note: 'Purchases for the property, with receipts',
      value: money(-t.expensesCents),
    },
  ];
  if (t.ownerStayCleaningCents > 0) {
    rows.push({
      icon: 'owner-stay-cleaning',
      label: 'Owner-Stay Cleaning',
      note: 'Standard cleaning fee after your stays',
      value: money(-t.ownerStayCleaningCents),
    });
  }
  if (t.adjustmentsCents !== 0 || d.lines.some((l) => l.kind === 'ADJUSTMENT')) {
    rows.push({
      icon: 'adjustments',
      label: 'Adjustments',
      note: 'Corrections, listed below',
      value: money(t.adjustmentsCents),
    });
  }

  const netW = 190;
  const gap = 12;
  const leftW = CONTENT - netW - gap;
  const rowH = 34;
  const h = 10 + rows.length * rowH;
  const x = PAGE.margin;
  doc.roundedRect(x, top, leftW, h, 14).lineWidth(0.75).stroke(C.line);
  let y = top + 5;
  for (const [i, r] of rows.entries()) {
    icon(doc, r.icon, x + 14, y + 6, 22);
    write(doc, r.label, x + 46, y + 6.5, { size: 10, weight: 600, color: C.ink, width: leftW - 170, oneLine: true });
    write(doc, r.note, x + 46, y + 19.5, { size: 7.5, color: C.muted, width: leftW - 150, oneLine: true });
    write(doc, r.value, x + 14, y + 11, { size: 10.5, weight: 700, color: C.ink, width: leftW - 28, align: 'right' });
    if (i < rows.length - 1) {
      doc
        .moveTo(x + 46, y + rowH)
        .lineTo(x + leftW - 14, y + rowH)
        .lineWidth(0.5)
        .stroke(C.lineSoft);
    }
    y += rowH;
  }

  // Net, on navy, beside the figures.
  const nx = x + leftW + gap;
  doc.roundedRect(nx, top, netW, h, 14).fill(C.navy);
  glow(doc, () => doc.roundedRect(nx, top, netW, h, 14), [
    [nx + netW - 10, top - 10, 70],
    [nx + 20, top + h + 30, 60],
  ]);
  const mid = top + h / 2;
  doc.circle(nx + 21.5, mid - 25.5, 3).fill(C.sky);
  label(doc, 'Net Revenue', nx + 29, mid - 28.5, C.sky, { size: 7.5, spacing: 1.4 });
  write(doc, money(t.netCents), nx + 18, mid - 16, {
    size: 26,
    weight: 700,
    color: '#ffffff',
    width: netW - 36,
    oneLine: true,
  });
  write(doc, d.released ? `Paid ${formatDate(d.released.on)}` : 'To be paid on release', nx + 18, mid + 17, {
    size: 8.5,
    color: C.navyMuted,
    width: netW - 36,
    oneLine: true,
  });
  return top + h;
}

/**
 * Where the month's revenue went: one bar split into net revenue, the plan fee, expenses, owner-stay cleaning and any
 * deductions, with a key. Widths are proportions of the given totals. Left out when there's no revenue, or the net is
 * negative (only a preview can be).
 */
function breakdown({ doc, d }: Ctx, top: number): number {
  const t = d.totals;
  if (t.grossCents <= 0 || t.netCents < 0) return top;
  const parts = [
    { label: 'Net Revenue', cents: t.netCents, color: C.net },
    { label: d.plan ? `${d.plan.name} fee` : 'Management fee', cents: t.managementFeeCents, color: C.lavender },
    { label: 'Expenses', cents: t.expensesCents, color: C.blueLight },
    { label: 'Owner-stay cleaning', cents: t.ownerStayCleaningCents, color: C.amberMid },
    { label: 'Deductions', cents: Math.max(-t.adjustmentsCents, 0), color: C.dangerLight },
  ].filter((p) => p.cents > 0);
  const whole = parts.reduce((sum, p) => sum + p.cents, 0);

  const y0 = top + 14;
  label(doc, `Where ${monthName(d.month).split(' ')[0]}’s revenue went`, PAGE.margin, y0, C.skyDeep);
  // The key, on the label's line, flush right.
  const keyW = (p: { label: string }) => 10 + widthOf(doc, p.label, 500, 7.5);
  let kx = PAGE.margin + CONTENT - parts.reduce((sum, p) => sum + keyW(p), 0) - (parts.length - 1) * 14;
  for (const p of parts) {
    doc.circle(kx + 3, y0 + 3.2, 3).fill(p.color);
    write(doc, p.label, kx + 10, y0 - 0.5, { size: 7.5, weight: 500, color: C.muted });
    kx += keyW(p) + 14;
  }
  const barY = y0 + 13;
  const barH = 9;
  doc.save();
  doc.roundedRect(PAGE.margin, barY, CONTENT, barH, barH / 2).clip();
  let x = PAGE.margin;
  for (const [i, p] of parts.entries()) {
    const w = i === parts.length - 1 ? PAGE.margin + CONTENT - x : (CONTENT * p.cents) / whole;
    doc.rect(x, barY, w, barH).fill(p.color);
    // A hairline of white between parts.
    if (i > 0) doc.rect(x - 0.75, barY, 1.5, barH).fill('#ffffff');
    x += w;
  }
  // A soft sheen over the bar, like the app's pills.
  const sheen = doc.linearGradient(0, barY, 0, barY + barH);
  sheen.stop(0, '#ffffff', 0.35).stop(0.5, '#ffffff', 0).stop(1, '#000000', 0.06);
  doc.rect(PAGE.margin, barY, CONTENT, barH).fill(sheen);
  doc.restore();
  return barY + barH;
}

type Column = { label: string; width: number; align?: 'left' | 'right' };
type Cell = {
  text: string;
  note?: string;
  bold?: boolean;
  /** Shown as a tinted pill (booking channels). */
  pill?: { fill: string; ink: string };
  /** A small 3D icon before the text (expense categories). */
  icon?: Icon;
};
interface Table {
  title: string;
  icon: Icon;
  subtitle: string;
  total: string;
  columns: Column[];
  rows: Cell[][];
  empty: string;
}

/** A titled table. Rows that would cross the footer go to a new page, with the headings repeated. */
function table(ctx: Ctx, top: number, tb: Table): number {
  const { doc } = ctx;
  const rowHeight = (cells: Cell[]) => (cells.some((c) => c.note) ? 27 : 20);
  const headings = (y: number) => {
    icon(doc, tb.icon, PAGE.margin, y - 3, 22);
    write(doc, tb.title, PAGE.margin + 30, y + 1, { size: 12.5, weight: 600, color: C.ink });
    if (tb.subtitle) {
      const tw = widthOf(doc, tb.title, 600, 12.5);
      write(doc, tb.subtitle, PAGE.margin + 30 + tw + 8, y + 4.5, { size: 8.5, color: C.muted });
    }
    write(doc, tb.total, PAGE.margin, y + 2, {
      size: 10.5,
      weight: 700,
      color: C.ink,
      width: CONTENT - 10,
      align: 'right',
    });
    const hy = y + 23;
    doc.roundedRect(PAGE.margin, hy, CONTENT, 17, 6).fill(C.ground);
    let x = PAGE.margin;
    for (const col of tb.columns) {
      label(doc, col.label, x + 10, hy + 5.5, C.muted, { width: col.width - 20, align: col.align ?? 'left' });
      x += col.width;
    }
    return hy + 24;
  };

  // Keep the heading with at least one row.
  let y = top;
  if (y + 47 + (tb.rows[0] ? rowHeight(tb.rows[0]) : 17) > FOOTER_TOP) y = continuation(ctx);
  y = headings(y);
  if (tb.rows.length === 0) {
    write(doc, tb.empty, PAGE.margin + 10, y, { size: 9, color: C.muted });
    return y + 14;
  }
  for (const [r, cells] of tb.rows.entries()) {
    const h = rowHeight(cells);
    if (y + h > FOOTER_TOP) y = headings(continuation(ctx));
    let x = PAGE.margin;
    for (const [i, cell] of cells.entries()) {
      const col = tb.columns[i]!;
      const cx = x + 10;
      const cw = col.width - 20;
      if (cell.pill && cell.text) {
        const pw = widthOf(doc, cell.text, 600, 7.5) + 14;
        doc.roundedRect(cx, y - 2.5, pw, 13, 6.5).fill(cell.pill.fill);
        write(doc, cell.text, cx + 7, y + 0.5, { size: 7.5, weight: 600, color: cell.pill.ink });
      } else if (cell.icon && cell.text) {
        icon(doc, cell.icon, cx - 1, y - 3.5, 15);
        write(doc, cell.text, cx + 19, y, { size: 9, color: C.ink, width: cw - 19, oneLine: true });
      } else {
        write(doc, cell.text, cx, y, {
          size: 9,
          weight: cell.bold ? 700 : 400,
          color: C.ink,
          width: cw,
          align: col.align ?? 'left',
          oneLine: true,
        });
      }
      if (cell.note) {
        write(doc, cell.note, cx, y + 12, {
          size: 7.5,
          color: C.muted,
          width: cw,
          align: col.align ?? 'left',
          oneLine: true,
        });
      }
      x += col.width;
    }
    if (r < tb.rows.length - 1) {
      doc
        .moveTo(PAGE.margin + 10, y + h - 6)
        .lineTo(PAGE.margin + CONTENT - 10, y + h - 6)
        .lineWidth(0.5)
        .stroke(C.lineSoft);
    }
    y += h;
  }
  return y - 6;
}

/** A new page with a slim navy band: the logo, the property and month. Returns where content starts. */
function continuation({ doc, d }: Ctx): number {
  doc.addPage();
  const h = 40;
  doc.rect(0, 0, PAGE.width, h).fill(C.navy);
  const logoH = 26;
  doc.image(LOGO.path, PAGE.margin - 2, (h - logoH) / 2, { height: logoH, width: logoH * LOGO.ratio });
  write(doc, `${d.property.name} · ${monthName(d.month)}`, PAGE.margin, 15, {
    size: 9,
    weight: 600,
    color: '#ffffff',
    width: CONTENT,
    align: 'right',
    oneLine: true,
  });
  strip(doc, h, 3);
  return h + 26;
}

function footers({ doc, d }: Ctx) {
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    doc
      .moveTo(PAGE.margin, FOOTER_TOP + 8)
      .lineTo(PAGE.margin + CONTENT, FOOTER_TOP + 8)
      .lineWidth(0.5)
      .stroke(C.line);
    write(
      doc,
      'Amounts in Canadian dollars. TruHost is not registered for GST, so no tax is charged. Gross revenue is each stay’s payout less the guest cleaning fee, split per night across months.',
      PAGE.margin,
      FOOTER_TOP + 16,
      { size: 7, color: C.muted, width: CONTENT - 140 },
    );
    const ask = 'Questions about this statement? ';
    const askW = widthOf(doc, ask, 400, 7);
    const askY = FOOTER_TOP + 36;
    write(doc, ask, PAGE.margin, askY, { size: 7, color: C.muted, oneLine: true });
    write(doc, d.contactEmail, PAGE.margin + askW, askY, { size: 7, weight: 600, color: C.skyDeep, oneLine: true });
    doc.link(PAGE.margin + askW, askY - 1, widthOf(doc, d.contactEmail, 600, 7), 9, `mailto:${d.contactEmail}`);

    write(doc, `Page ${i - range.start + 1} of ${range.count}`, PAGE.margin, FOOTER_TOP + 16, {
      size: 7,
      weight: 600,
      color: C.ink,
      width: CONTENT,
      align: 'right',
      oneLine: true,
    });
    write(doc, `Statement ${d.statementId.slice(0, 8)}`, PAGE.margin, FOOTER_TOP + 26, {
      size: 7,
      color: C.muted,
      width: CONTENT,
      align: 'right',
      oneLine: true,
    });
  }
}
