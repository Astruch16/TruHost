import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Dialog } from './dialog';

describe('Dialog', () => {
  it('keeps the title fixed and scrolls only the body, inside the rounded card, with the portal scrollbar', () => {
    render(
      <Dialog open onOpenChange={vi.fn()} title="Edit Cedar Suite" footer={<button>Save</button>}>
        <p>Long form</p>
      </Dialog>,
    );
    const card = screen.getByRole('dialog');
    expect(card).toHaveClass('overflow-hidden', 'rounded-card', 'flex-col');
    expect(card).not.toHaveClass('overflow-y-auto');

    const body = screen.getByText('Long form').parentElement!;
    expect(body).toHaveClass('scroll-area', 'overflow-y-auto');
    expect(body).toContainElement(screen.getByRole('button', { name: 'Save' }));
    const header = card.firstElementChild!;
    expect(header).toContainElement(screen.getByRole('heading', { name: 'Edit Cedar Suite' }));
    expect(body).not.toContainElement(header as HTMLElement);

    // A hairline under the title appears once the body has scrolled, and goes when back at the top.
    expect(header).toHaveClass('border-transparent');
    fireEvent.scroll(body, { target: { scrollTop: 80 } });
    expect(header).toHaveClass('border-line-soft');
    fireEvent.scroll(body, { target: { scrollTop: 0 } });
    expect(header).toHaveClass('border-transparent');
  });

  it('leaves room above the body’s first row, so its rings and focus outlines are not clipped', () => {
    render(
      <Dialog open onOpenChange={vi.fn()} title="Fixture Suite Calendar">
        <p>First row</p>
      </Dialog>,
    );
    const body = screen.getByText('First row').parentElement!;
    // 4px of room (enough for a 2px outline 2px out), taken from the header so the gap between them is unchanged.
    expect(body).toHaveClass('pt-1');
    expect(screen.getByRole('dialog').firstElementChild).toHaveClass('pb-3');
  });
});
