import { describe, expect, it } from 'vitest';
import { sampleReceiptPdf } from './sample-receipt.js';

/** The page's height in points, from the PDF's (uncompressed) MediaBox. */
const pageHeight = (pdf: Buffer) => Number(/\/MediaBox \[0 0 300 ([\d.]+)\]/.exec(pdf.toString('latin1'))![1]);

describe('sample receipt', () => {
  const receipt = { vendor: 'Costco', description: 'Restock: paper towels', amountCents: 8_412, date: '2026-10-06' };

  it('is a one-page PDF, as tall as its content', async () => {
    const short = await sampleReceiptPdf({ ...receipt, category: 'SUPPLIES' });
    expect(short.subarray(0, 5).toString()).toBe('%PDF-');
    expect((short.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length).toBe(1);
    const long = await sampleReceiptPdf({
      ...receipt,
      description: 'Restock: paper towels, soap, coffee, dish tabs, laundry pods and a spare set of bath towels',
    });
    expect(pageHeight(long)).toBeGreaterThan(pageHeight(short));
  });

  it('draws a receipt for any category, or none', async () => {
    for (const category of ['REPAIRS_MAINTENANCE', 'CLEANING', 'OTHER', null] as const) {
      await expect(sampleReceiptPdf({ ...receipt, category })).resolves.toBeInstanceOf(Buffer);
    }
  });
});
