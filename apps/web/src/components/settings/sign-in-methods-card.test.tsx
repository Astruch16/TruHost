import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { SecurityUser } from '../../lib/security-user';
import { SignInMethodsCard } from './sign-in-methods-card';

let user: Partial<SecurityUser> | null = null;
vi.mock('../../lib/security-user', () => ({
  useSecurityUser: () => ({ user, sessionId: 's1', isLoaded: true }),
}));
vi.mock('../../lib/reverify', () => ({ useSecureAction: (f: unknown) => f }));

describe('SignInMethodsCard', () => {
  it('labels each method in Title Case', () => {
    user = { passwordEnabled: false, externalAccounts: [] } as unknown as SecurityUser;
    render(<SignInMethodsCard />);
    expect(screen.getByText('Not Set')).toBeInTheDocument();
    expect(screen.getByText('Not Connected')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add a Password' })).toBeInTheDocument();
  });

  it('says when a password is set and Google is linked', () => {
    user = {
      passwordEnabled: true,
      externalAccounts: [{ provider: 'google', emailAddress: 'owner@example.test' }],
    } as unknown as SecurityUser;
    render(<SignInMethodsCard />);
    expect(screen.getByText('Set')).toBeInTheDocument();
    expect(screen.getByText('Connected')).toBeInTheDocument();
    expect(screen.getByText(/as owner@example\.test/)).toBeInTheDocument();
  });
});
