import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Table, TBody, Td, Th, THead, Tr } from './table';

describe('Th', () => {
  it('is the small grey heading by default, and a size up, bold and in ink when strong', () => {
    render(
      <Table>
        <THead>
          <tr>
            <Th>Plain</Th>
            <Th strong align="center">
              Strong
            </Th>
          </tr>
        </THead>
        <TBody>
          <tr>
            <Td>a</Td>
            <Td align="center">b</Td>
          </tr>
        </TBody>
      </Table>,
    );
    expect(screen.getByRole('columnheader', { name: 'Plain' })).toHaveClass('font-semibold');
    expect(screen.getByRole('columnheader', { name: 'Plain' })).not.toHaveClass('font-bold');
    const strong = screen.getByRole('columnheader', { name: 'Strong' });
    expect(strong).toHaveClass('text-sm', 'font-bold', 'text-ink', 'text-center');
    expect(strong).not.toHaveClass('font-semibold');
    expect(screen.getByRole('cell', { name: 'b' })).toHaveClass('text-center');
  });
});

describe('Tr', () => {
  it('hides the hairlines above and below a highlighted row, so they do not cut across its fill', () => {
    render(
      <Table>
        <TBody>
          <Tr interactive>
            <Td>one</Td>
          </Tr>
        </TBody>
      </Table>,
    );
    const row = screen.getByRole('row');
    expect(row).toHaveClass('hover:*:bg-ground', 'hover:*:border-transparent', '[&:hover+tr>td]:border-transparent');
    expect(row).toHaveClass('focus-within:*:border-transparent', '[&:focus-within+tr>td]:border-transparent');
  });
});

describe('Table', () => {
  it('fades the heading line while the first (interactive) row is highlighted', () => {
    render(
      <Table>
        <THead>
          <tr>
            <Th>Name</Th>
          </tr>
        </THead>
        <TBody>
          <Tr interactive>
            <Td>one</Td>
          </Tr>
        </TBody>
      </Table>,
    );
    expect(screen.getByRole('table')).toHaveClass(
      '[&:has(>tbody>tr[data-interactive]:first-child:hover)>thead>tr>th]:border-transparent',
    );
    expect(screen.getAllByRole('row')[1]).toHaveAttribute('data-interactive');
    expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveClass('transition-colors');
  });
});
