import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buttonStyles, type ButtonVariant } from './styles';

const VARIANTS: ButtonVariant[] = ['primary', 'secondary', 'quiet', 'danger', 'danger-outline', 'danger-solid'];
const classes = (variant: ButtonVariant) => buttonStyles({ variant }).split(/\s+/);

describe('buttonStyles motion', () => {
  it.each(VARIANTS)('%s lifts on hover and settles when pressed, like the primary', (variant) => {
    const list = classes(variant);
    // The primary carries its own motion and fill; every other variant shares btn-motion.
    expect(list).toContain(variant === 'primary' ? 'btn-primary' : 'btn-motion');
    expect(list).not.toContain(variant === 'primary' ? 'btn-motion' : 'btn-primary');
    // Positioned, so the strip under a raised button sits under it.
    expect(list).toContain('relative');
  });

  it.each(VARIANTS.filter((v) => v !== 'primary'))('%s deepens its own fill when pressed', (variant) => {
    expect(classes(variant).some((c) => c.startsWith('active:not-disabled:bg-'))).toBe(true);
  });

  it('btn-motion matches the primary: a 1px lift on hover, back to rest (quicker) when pressed', () => {
    const css = readFileSync(join(__dirname, '../styles.css'), 'utf8');
    const block = (name: string) => {
      const start = css.indexOf(`@utility ${name} {`);
      expect(start).toBeGreaterThan(-1);
      return css.slice(start, css.indexOf('\n}\n', start));
    };
    for (const name of ['btn-primary', 'btn-motion']) {
      const rule = block(name);
      expect(rule).toContain('transform 320ms cubic-bezier(0.25, 1, 0.5, 1)');
      expect(rule).toMatch(/&:hover:not\(:disabled, \[aria-disabled='true'\]\) \{[^}]*transform: translateY\(-1px\)/);
      expect(rule).toMatch(
        /&:active:not\(:disabled, \[aria-disabled='true'\]\) \{[^}]*transform: translateY\(0\);\s*transition-duration: 120ms/,
      );
    }
  });
});
