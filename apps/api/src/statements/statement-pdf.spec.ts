import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { StatementLine } from '../reporting/statement.js';
import { categoryIcon, hankenCovers, iconPath, renderStatementPdf, type StatementDocument } from './statement-pdf.js';

const line = (l: Partial<StatementLine> & Pick<StatementLine, 'kind' | 'date' | 'amountCents'>): StatementLine => ({
  bookingId: null,
  expenseId: null,
  adjustmentId: null,
  endDate: null,
  channel: null,
  category: null,
  description: '',
  detail: null,
  nights: null,
  totalNights: null,
  stayGrossCents: null,
  cancelled: false,
  payoutPending: false,
  ...l,
});

const month: StatementDocument = {
  statementId: '01a141bb-0000-7000-8000-000000000000',
  status: 'RELEASED',
  property: { name: 'Cedar Cabin', address: ['45 Alpine Way', 'Whistler, BC V8E 0A1'] },
  owners: ['Test Owner'],
  month: '2026-09',
  plan: { name: 'TruPlan', managementFeeBps: 2200 },
  totals: {
    nightsBooked: 9,
    grossCents: 273000,
    managementFeeBps: 2200,
    managementFeeCents: 60060,
    expensesCents: 8975,
    ownerStayCleaningCents: 15000,
    adjustmentsCents: 0,
    netCents: 188965,
  },
  lines: [
    line({
      kind: 'STAY',
      date: '2026-09-01',
      endDate: '2026-09-04',
      channel: 'AIRBNB',
      nights: 3,
      totalNights: 3,
      amountCents: 96000,
    }),
    line({
      kind: 'STAY',
      date: '2026-09-13',
      endDate: '2026-09-19',
      channel: 'BOOKING_COM',
      nights: 6,
      totalNights: 6,
      amountCents: 177000,
    }),
    line({ kind: 'OWNER_STAY_CLEANING', date: '2026-09-09', endDate: '2026-09-11', amountCents: -15000 }),
    line({
      kind: 'EXPENSE',
      date: '2026-09-05',
      category: 'SUPPLIES',
      description: 'Firewood',
      detail: 'Hardware Store',
      amountCents: -8975,
    }),
  ],
  released: { on: '2026-10-05', paymentReference: 'REF-1' },
  contactEmail: 'hello@truhost.example',
  generatedAt: new Date('2026-10-05T17:00:00Z'),
};

/** Object dictionaries aren't compressed, so page, font and image entries can be counted in the raw bytes. */
const count = (pdf: Buffer, pattern: RegExp) => pdf.toString('latin1').match(pattern)?.length ?? 0;
const pages = (pdf: Buffer) => count(pdf, /\/Type \/Page\b/g);

describe('renderStatementPdf', () => {
  it('fits a typical month on one page, in Hanken Grotesk, with the logo and icons', async () => {
    const pdf = await renderStatementPdf(month);
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pages(pdf)).toBe(1);
    for (const weight of ['Regular', 'Medium', 'SemiBold', 'Bold']) {
      expect(pdf.toString('latin1')).toContain(`HankenGrotesk-${weight}`);
    }
    expect(count(pdf, /\/BaseFont \/Helvetica/g)).toBe(0);
    expect(count(pdf, /\/Subtype \/Image/g)).toBeGreaterThan(5);
    // The contact address is a mailto link.
    expect(pdf.toString('latin1')).toContain('mailto:hello@truhost.example');
  });

  it('flows a long month onto more pages', async () => {
    const pdf = await renderStatementPdf({
      ...month,
      status: 'DRAFT',
      released: null,
      lines: [
        ...month.lines,
        ...Array.from({ length: 40 }, (_, i) =>
          line({
            kind: 'EXPENSE',
            date: '2026-09-10',
            category: 'UTILITIES',
            description: `Bill ${i}`,
            amountCents: -100,
          }),
        ),
      ],
    });
    expect(pages(pdf)).toBeGreaterThan(1);
  });

  it('falls back to Helvetica for text Hanken’s Latin file lacks', async () => {
    expect(hankenCovers('Zoë Côté · −$12.50 – Sep')).toBe(true);
    expect(hankenCovers('Łódź')).toBe(false);
    const pdf = await renderStatementPdf({ ...month, owners: ['Łucja Nowak'] });
    expect(pages(pdf)).toBe(1);
    expect(count(pdf, /\/BaseFont \/Helvetica-Bold/g)).toBe(1);
  });

  it('has an icon for every expense category, and the receipt for the rest', () => {
    const categories = [
      'SUPPLIES',
      'REPAIRS_MAINTENANCE',
      'FURNISHINGS',
      'UTILITIES',
      'INTERNET',
      'SUBSCRIPTIONS',
      'LICENSING_PERMITS',
      'INSURANCE',
      'STRATA',
    ] as const;
    for (const c of categories) {
      expect(categoryIcon(c)).toBe(`category-${c.toLowerCase().replace(/_/g, '-')}`);
      expect(existsSync(iconPath(categoryIcon(c)))).toBe(true);
    }
    expect(categoryIcon('CLEANING')).toBe('expenses');
    expect(categoryIcon('OTHER')).toBe('expenses');
    expect(categoryIcon(null)).toBe('expenses');
    for (const name of [
      'revenue',
      'fee',
      'expenses',
      'owner-stay-cleaning',
      'adjustments',
      'stays',
      'owner-stays',
    ] as const) {
      expect(existsSync(iconPath(name))).toBe(true);
    }
  });
});
