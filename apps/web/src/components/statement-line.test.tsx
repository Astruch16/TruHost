import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StatementLine } from './statement-line';

describe('StatementLine', () => {
  it('shows a word in a black-outlined pill when there is no amount', () => {
    render(
      <dl>
        <StatementLine icon={null} label="Expenses" note="None this month" value={null} empty="None" />
      </dl>,
    );
    expect(screen.getByText('None')).toHaveClass('rounded-full', 'border', 'border-ink');
  });
});
