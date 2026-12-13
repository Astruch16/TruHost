import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { useState } from 'react';
import { SettingsShell } from './settings-shell';

function Switching() {
  const [active, setActive] = useState('/account');
  return (
    <SettingsShell me={undefined} preview={{ active, onPick: setActive }}>
      <p>{active}</p>
    </SettingsShell>
  );
}

function renderShell() {
  const root = createRootRoute();
  const page = createRoute({ getParentRoute: () => root, path: '/', component: Switching });
  const router = createRouter({ routeTree: root.addChildren([page]), history: createMemoryHistory() });
  render(<RouterProvider router={router} />);
}

describe('SettingsShell', () => {
  it('slides the next section in from the side it moved towards', async () => {
    renderShell();
    const shown = () => document.querySelector('[data-section]')!;
    expect(await screen.findByText('/account')).toBeInTheDocument();
    expect(shown()).toHaveAttribute('data-section', '/account');
    expect(shown().className).not.toMatch(/animate-slide/);

    await userEvent.click(screen.getByRole('link', { name: /Notifications/ }));
    expect(shown()).toHaveAttribute('data-section', '/account/notifications');
    expect(shown()).toHaveClass('animate-slide-from-right');

    await userEvent.click(screen.getByRole('link', { name: /Security/ }));
    expect(shown()).toHaveAttribute('data-section', '/account/security');
    expect(shown()).toHaveClass('animate-slide-from-left');
  });
});
