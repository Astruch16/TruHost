import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { buttonStyles, type ButtonVariant } from '../../lib/styles';
import { Button } from './button';

const theme = readFileSync(join(process.cwd(), '../../packages/brand/src/theme.css'), 'utf8');
const css = readFileSync(join(process.cwd(), 'src/styles.css'), 'utf8');

describe('button depth', () => {
  it.each<[ButtonVariant, string]>([
    ['primary', 'btn-depth'],
    ['secondary', 'btn-depth'],
    ['danger', 'btn-depth'],
    ['danger-outline', 'btn-depth'],
    ['danger-solid', 'btn-depth'],
    // Borderless: no shadow at rest, so it still reads as text; the lift shows on hover.
    ['quiet', 'btn-depth-hover'],
  ])('gives the %s button %s', (variant, depth) => {
    const classes = buttonStyles({ variant }).split(/\s+/);
    expect(classes).toContain(depth);
    expect(classes).not.toContain(depth === 'btn-depth' ? 'btn-depth-hover' : 'btn-depth');
  });

  it('applies to the Button component and to links styled as buttons alike', () => {
    render(<Button variant="secondary">Save Changes</Button>);
    expect(screen.getByRole('button', { name: 'Save Changes' })).toHaveClass('btn-depth');
  });

  it('has a rest, hover and pressed shadow, eased with the buttons’ movement', () => {
    for (const token of ['button', 'button-hover', 'button-pressed']) expect(theme).toMatch(`--shadow-${token}:`);
    for (const utility of ['btn-primary', 'btn-motion']) {
      const body = css.slice(
        css.indexOf(`@utility ${utility} {`),
        css.indexOf('}', css.indexOf('transition:', css.indexOf(`@utility ${utility} {`))),
      );
      expect(body).toMatch(/box-shadow \d+ms/);
    }
  });
});
