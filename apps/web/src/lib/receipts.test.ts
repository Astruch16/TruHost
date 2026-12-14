import { describe, expect, it } from 'vitest';
import { receiptPreviewKind } from './receipts';

describe('receiptPreviewKind', () => {
  it.each([
    ['application/pdf', 'pdf'],
    ['image/jpeg', 'image'],
    ['image/png', 'image'],
    ['image/webp', 'image'],
    ['image/heic', 'none'],
    ['text/plain', 'none'],
  ])('%s → %s', (type, kind) => expect(receiptPreviewKind(type)).toBe(kind));
});
