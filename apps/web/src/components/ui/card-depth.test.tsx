import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { KpiCard } from '../dashboard/kpi-card';
import { Card } from './card';
import { SkeletonCard, SkeletonKpi } from './skeleton';

const theme = readFileSync(join(process.cwd(), '../../packages/brand/src/theme.css'), 'utf8');
const px = (token: string) => Number(new RegExp(`--radius-${token}:\\s*(\\d+)px`).exec(theme)?.[1]);

describe('card radii', () => {
  it('step down with each level of nesting: card, card inside it, control, small control', () => {
    const steps = ['card', 'inner', 'control', 'control-sm'].map(px);
    expect(steps).toEqual([24, 16, 12, 10]);
  });

  it('has a shadow token for each kind of card', () => {
    for (const token of ['card', 'card-inner', 'card-hover']) expect(theme).toMatch(new RegExp(`--shadow-${token}:`));
  });
});

describe('card depth', () => {
  it('lifts a card with a shadow instead of a border, and a card inside it with a lower one', () => {
    render(
      <Card title="Outer">
        <Card inner title="Inner" />
      </Card>,
    );
    const outer = screen.getByText('Outer').closest('section')!;
    const inner = screen.getByText('Inner').closest('section')!;
    expect(outer).toHaveClass('rounded-card', 'shadow-card');
    expect(inner).toHaveClass('rounded-inner', 'shadow-card-inner');
    for (const card of [outer, inner]) expect(card.className).not.toMatch(/(^|\s)border(\s|$)/);
  });

  it('draws a figure as a card on the page, or as a nested card inside one', () => {
    render(
      <>
        <KpiCard label="On the page" value="1" support="" />
        <KpiCard nested label="In a card" value="2" support="" />
      </>,
    );
    expect(screen.getByText('On the page').closest('section')).toHaveClass('rounded-card', 'shadow-card');
    // A figure inside a card keeps a card's full depth (inner corners), so it stands up off the card it sits in.
    const nested = screen.getByText('In a card').closest('section');
    expect(nested).toHaveClass('rounded-inner', 'shadow-card');
    expect(nested).not.toHaveClass('shadow-card-inner');
  });

  it('gives the loading placeholders the same corners and depth as what they stand in for', () => {
    const { container } = render(
      <>
        <SkeletonCard title />
        <SkeletonCard inner title />
        <SkeletonKpi />
        <SkeletonKpi nested />
      </>,
    );
    const [card, inner, kpi, nestedKpi] = [...container.children];
    expect(card).toHaveClass('rounded-card', 'shadow-card');
    expect(inner).toHaveClass('rounded-inner', 'shadow-card-inner');
    expect(kpi).toHaveClass('rounded-card', 'shadow-card');
    expect(nestedKpi).toHaveClass('rounded-inner', 'shadow-card');
    expect(nestedKpi).not.toHaveClass('shadow-card-inner');
  });
});
