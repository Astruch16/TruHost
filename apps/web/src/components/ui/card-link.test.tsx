import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { cardLinkStyles } from '../../lib/styles';
import { Card } from './card';
import { CardLinkLabel } from './card-link';
import { SkeletonCard } from './skeleton';

const css = readFileSync(join(process.cwd(), 'src/styles.css'), 'utf8');
/** The body of one `@utility` block in styles.css. */
const utility = (name: string) => {
  const start = css.indexOf(`@utility ${name} {`);
  expect(start, name).toBeGreaterThan(-1);
  return css.slice(start, css.indexOf('\n}\n', start));
};

describe('a card’s link', () => {
  it('sits at the right end of the title’s line, on its baseline, beside the actions rather than among them', () => {
    render(
      <Card
        title="Damage Reports"
        link={
          <a href="/admin/damage" className={cardLinkStyles}>
            <CardLinkLabel>See All</CardLinkLabel>
          </a>
        }
        actions={<button type="button">Report Damage</button>}
      />,
    );
    const heading = screen.getByRole('heading', { name: 'Damage Reports' });
    const link = screen.getByRole('link', { name: 'See All' });
    const row = heading.parentElement!;
    expect(row).toHaveClass('flex', 'items-baseline', 'justify-between');
    expect(row).toContainElement(link);
    expect(link.parentElement).toHaveClass('ml-auto', 'shrink-0');
    // The title's column takes the room, so the link ends at the card's right (or the actions' left).
    expect(row.parentElement).toHaveClass('grow');
    expect(row).not.toContainElement(screen.getByRole('button', { name: 'Report Damage' }));
  });

  it('underlines its label and nudges its arrow on hover; no arrow for one that opens in place', () => {
    const { rerender } = render(
      <a href="/x" className={cardLinkStyles}>
        <CardLinkLabel>Full Calendar</CardLinkLabel>
      </a>,
    );
    const link = screen.getByRole('link', { name: 'Full Calendar' });
    expect(link).toHaveClass('link-arrow', 'text-primary', 'whitespace-nowrap');
    expect(screen.getByText('Full Calendar')).toHaveClass('link-underline-inner');
    expect(link.querySelector('svg:last-child')).not.toBeNull();

    rerender(
      <a href="/x" className={cardLinkStyles}>
        <CardLinkLabel arrow={false}>See All</CardLinkLabel>
      </a>,
    );
    expect(screen.getByRole('link', { name: 'See All' }).querySelector('svg')).toBeNull();
  });

  it('has a placeholder on the title’s line in the loading card', () => {
    const { container } = render(<SkeletonCard title="Supplies" link />);
    const row = container.querySelector('.items-baseline')!;
    expect(row).toHaveTextContent('Supplies');
    expect(row.querySelector('.ml-auto .animate-skeleton')).not.toBeNull();
  });
});

describe('the link hover', () => {
  it('draws the underline in from the left and lets it leave to the right', () => {
    for (const name of ['link-underline', 'link-underline-inner']) {
      const body = utility(name);
      // At rest the line is anchored right, so shrinking carries it off that way; on hover it grows from the left.
      expect(body, name).toMatch(/^\s*background-position: 100% 100%;/m);
      expect(body, name).toMatch(/background-position: 0 100%;\s*background-size: 100% 1\.5px;/);
      expect(body, name).toContain('transition: background-size');
    }
  });

  it('moves a link’s trailing arrow forward with it', () => {
    const body = utility('link-arrow');
    expect(body).toContain('> svg:last-child');
    expect(body).toContain('transform: translateX(3px)');
    expect(body).toContain('&:focus-visible > svg:last-child');
  });
});
