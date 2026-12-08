import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ApiClient } from '@truhost/api-client';
import type { Expense } from '@truhost/shared';
import type { ReactNode } from 'react';
import { ApiContext } from '../../lib/api-context';
import { ExpensesList } from './expenses-list';
import { RemoveReceiptDialog } from './remove-receipt-dialog';

const ok = (data: unknown) => Promise.resolve({ data, response: new Response(null, { status: 200 }) });

const RECEIPT = {
  id: 'r1',
  fileId: 'f-r1',
  receiptDate: '2026-10-03',
  description: null,
  filename: 'costco-oct-3.pdf',
  contentType: 'application/pdf',
};
const EXPENSE: Expense = {
  id: 'e1',
  propertyId: 'p1',
  category: 'SUPPLIES',
  bearer: 'OWNER',
  incurredOn: '2026-10-03',
  vendor: 'Costco',
  description: 'Toilet paper and soap',
  amountCents: 8_742,
  gstCents: null,
  pstCents: null,
  receipts: [RECEIPT],
  missingReceipt: false,
  voidedAt: null,
  voidReason: null,
};

function renderWith(api: Partial<ApiClient>, ui: ReactNode) {
  render(
    <ApiContext.Provider value={api as ApiClient}>
      <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>
    </ApiContext.Provider>,
  );
}

describe('receipts on the expenses list', () => {
  it('each receipt opens from its name and has its own remove button', async () => {
    const onView = vi.fn();
    const onRemoveReceipt = vi.fn();
    renderWith(
      {},
      <ExpensesList
        month="2026-10"
        items={[EXPENSE]}
        loading={false}
        error={null}
        updating={false}
        onEdit={() => undefined}
        onVoid={() => undefined}
        onView={onView}
        onRemoveReceipt={onRemoveReceipt}
        onError={() => undefined}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: /^View receipt\s*costco-oct-3\.pdf$/ }));
    expect(onView).toHaveBeenCalledWith('f-r1');
    expect(onRemoveReceipt).not.toHaveBeenCalled();
    await userEvent.click(
      screen.getByRole('button', { name: 'Remove receipt costco-oct-3.pdf from Toilet paper and soap' }),
    );
    expect(onRemoveReceipt).toHaveBeenCalledWith(EXPENSE, RECEIPT);
    expect(onView).toHaveBeenCalledOnce();
  });

  it('removing one asks for a reason, then voids it (the record is kept)', async () => {
    const POST = vi.fn(() => ok({ ...RECEIPT, voidedAt: '2026-12-08T20:00:00Z' }));
    const onClose = vi.fn();
    renderWith(
      { POST } as unknown as ApiClient,
      <RemoveReceiptDialog expense={EXPENSE} receipt={RECEIPT} onClose={onClose} />,
    );
    const dialog = screen.getByRole('dialog', { name: 'Remove This Receipt?' });
    expect(
      within(dialog).getByText(/costco-oct-3\.pdf on Toilet paper and soap\. It stays on record/),
    ).toBeInTheDocument();
    const confirm = within(dialog).getByRole('button', { name: 'Remove receipt' });
    expect(confirm).toBeDisabled();
    await userEvent.type(within(dialog).getByLabelText(/Reason/), 'Wrong file');
    await userEvent.click(confirm);
    expect(POST).toHaveBeenCalledWith('/v1/receipts/{id}/void', {
      params: { path: { id: 'r1' } },
      body: { reason: 'Wrong file' },
    });
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
  });
});
