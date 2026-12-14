import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ApiClient } from '@truhost/api-client';
import { ApiContext } from '../../lib/api-context';
import type { ReceiptToView } from '../../lib/receipts';
import { ReceiptViewer } from './receipt-viewer';

const FILES: Record<string, { contentType: string; filename: string | null }> = {
  r1: { contentType: 'image/jpeg', filename: 'costco-front.jpg' },
  r2: { contentType: 'image/heic', filename: 'costco-back.heic' },
};

function renderViewer(receipt: ReceiptToView, fail = false) {
  const GET = vi.fn(async (_path: string, init: { params: { path: { id: string } } }) => {
    const id = init.params.path.id;
    if (fail) return { error: { status: 500, title: 'Server error' }, response: new Response(null, { status: 500 }) };
    return {
      data: { url: `https://files.example.test/${id}`, expiresAt: '2026-11-03T20:05:00.000Z', ...FILES[id]! },
      response: new Response(null, { status: 200 }),
    };
  });
  const onClose = vi.fn();
  render(
    <ApiContext.Provider value={{ GET } as unknown as ApiClient}>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <ReceiptViewer receipt={receipt} onClose={onClose} />
      </QueryClientProvider>
    </ApiContext.Provider>,
  );
  return { GET, onClose };
}

const receipt: ReceiptToView = {
  title: 'Coffee pods',
  details: ['Nov 3', 'Supplies', null, 'Costco'],
  amount: '$24.99',
  icon: 'expense-categories/supplies',
  files: [
    { fileId: 'r1', filename: 'costco-front.jpg' },
    { fileId: 'r2', filename: 'costco-back.heic' },
  ],
};

describe('ReceiptViewer', () => {
  it('shows what was bought above the receipt photo', async () => {
    renderViewer(receipt);
    const dialog = screen.getByRole('dialog', { name: 'Receipt' });
    expect(dialog).toHaveTextContent('Coffee pods');
    expect(dialog).toHaveTextContent('Nov 3 · Supplies · Costco');
    expect(dialog).toHaveTextContent('$24.99');
    expect(dialog.querySelector('[data-toy-icon="expense-categories/supplies"]')).not.toBeNull();
    // The file's name beside the 3D receipt.
    expect(screen.getByText('costco-front.jpg').parentElement!.querySelector('[data-toy-icon]')).toHaveAttribute(
      'data-toy-icon',
      'empty-states/no-receipts',
    );
    expect(await within(dialog).findByRole('img', { name: 'Receipt for Coffee pods' })).toHaveAttribute(
      'src',
      'https://files.example.test/r1',
    );
  });

  it('steps through several receipts, and says when one cannot be shown', async () => {
    const user = userEvent.setup();
    renderViewer(receipt);
    expect(screen.getByText('1 of 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous receipt' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Next receipt' }));
    expect(screen.getByText('2 of 2')).toBeInTheDocument();
    expect(await screen.findByText('This file can’t be shown here.')).toBeInTheDocument();
    expect(screen.getByText('costco-back.heic')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next receipt' })).toBeDisabled();
  });

  it('starts on the receipt that was chosen', async () => {
    renderViewer({ ...receipt, start: 1 });
    expect(screen.getByText('2 of 2')).toBeInTheDocument();
    expect(await screen.findByText('This file can’t be shown here.')).toBeInTheDocument();
  });

  it('offers a retry when the link fails to load', async () => {
    renderViewer({ ...receipt, files: [receipt.files[0]!] }, true);
    expect(await screen.findByText('We couldn’t load the receipt.')).toBeInTheDocument();
    expect(screen.queryByText('1 of 1')).not.toBeInTheDocument();
  });

  it('closes on Done', async () => {
    const user = userEvent.setup();
    const { onClose } = renderViewer(receipt);
    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(onClose).toHaveBeenCalled();
  });
});
