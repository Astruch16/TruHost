import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ApiClient } from '@truhost/api-client';
import type { Me } from '@truhost/shared';
import { ApiContext } from '../../lib/api-context';
import { pillStyles } from '../../lib/styles';
import { AvatarCard } from './avatar-card';

const person = (over: Partial<Me>): Me => ({
  id: 'u1',
  email: 'sam@example.com',
  firstName: 'Sam',
  lastName: 'Fixture',
  phone: null,
  staffRole: null,
  status: 'ACTIVE',
  guide: 'SAGE',
  avatar: null,
  weekStartsOn: 0,
  motion: 'SYSTEM',
  memberships: [],
  ...over,
});
const member = (role: 'OWNER' | 'CLEANER'): Me['memberships'] => [
  { id: 'm1', role, property: { id: 'p1', name: 'Fixture Suite' } },
];

const show = (me: Me) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ApiContext.Provider value={{} as ApiClient}>
        <AvatarCard me={me} />
      </ApiContext.Provider>
    </QueryClientProvider>,
  );

describe('AvatarCard', () => {
  it.each([
    ['Admin', 'lavender', person({ staffRole: 'ADMIN', memberships: member('OWNER') })],
    ['Owner', 'blue', person({ memberships: member('OWNER') })],
    ['Cleaner', 'amber', person({ memberships: member('CLEANER') })],
  ] as const)('shows the %s pill in its Team colour, with no guide', (label, tone, me) => {
    const { container } = show(me);
    expect(screen.getByText(label)).toHaveClass(...pillStyles(tone).split(/\s+/).filter(Boolean));
    expect(container.querySelector('[data-guide]')).toBeNull();
  });

  it('makes Add Photo the blue button', () => {
    show(person({ staffRole: 'ADMIN' }));
    expect(screen.getByRole('button', { name: 'Add Photo' })).toHaveClass('btn-primary');
  });
});
