import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Stepping a month only changes the page's `?month=`. The router scrolls the window back to the top on every
 * navigation unless told not to (`resetScroll` defaults to true), so a page scrolled down even a little jumped down on
 * each step. Every month step keeps the scroll where it is.
 */
const ROUTES = join(__dirname, '../routes');
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : name.endsWith('.tsx') && !name.includes('.test.') ? [path] : [];
  });

describe('month steps keep the scroll position', () => {
  const steps = files(ROUTES).flatMap((path) =>
    readFileSync(path, 'utf8')
      .split('\n')
      .flatMap((line, i) =>
        /navigate\(\{\s*search:\s*\{\s*month:/.test(line) ? [{ at: `${relative(ROUTES, path)}:${i + 1}`, line }] : [],
      ),
  );

  it('finds the month steps', () => {
    // Dashboard, bookings, expenses, statements, the admin and owner calendars, and the owner home.
    expect(steps.length).toBeGreaterThanOrEqual(7);
  });

  it.each(steps.map((s) => [s.at, s.line] as const))('%s passes resetScroll: false', (_at, line) => {
    expect(line).toContain('resetScroll: false');
  });
});
