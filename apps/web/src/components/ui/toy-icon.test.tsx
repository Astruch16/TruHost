import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ToyIcon } from './toy-icon';

describe('ToyIcon', () => {
  it('is decorative by default, on a tile, lifting on hover', () => {
    const { container } = render(<ToyIcon name="rooms/kitchen" size={40} />);
    const img = container.querySelector('img')!;
    expect(img).toHaveAttribute('alt', '');
    expect(img).toHaveAttribute('aria-hidden', 'true');
    expect(img).toHaveAttribute('width', '40');
    expect(img.parentElement).toHaveClass('toy-icon--tile', 'toy-icon--hover');
    expect(img.parentElement).toHaveStyle({ '--toy-size': '40px' });
  });

  it('is named when given a label, and can go without the tile', () => {
    render(<ToyIcon name="empty-states/revenue" motion="empty" tile={false} label="A piggy bank" />);
    const img = screen.getByRole('img', { name: 'A piggy bank' });
    expect(img).not.toHaveAttribute('aria-hidden');
    expect(img.parentElement).toHaveClass('toy-icon--empty');
    expect(img.parentElement).not.toHaveClass('toy-icon--tile');
  });
});
