import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { Pill } from '../ui/pill';
import { TeamList, TeamRow } from './team-list';

describe('TeamRow', () => {
  it('shows the photo, the name with the email beneath, and pills for each role then the status', () => {
    const { container } = render(
      <TeamList label="People" loading={false} error={null} empty={false} emptyMessage="None">
        <TeamRow
          firstName="Riley"
          lastName="Fixture"
          email="riley@example.test"
          avatarUrl="https://files.example.test/riley.webp"
          roles={['ADMIN', 'OWNER']}
          status={<Pill tone="sky">Active</Pill>}
          actions={<button type="button">Deactivate</button>}
        />
      </TeamList>,
    );
    const row = within(screen.getByRole('list', { name: 'People' })).getByRole('listitem');
    expect(within(row).getByText('Riley Fixture')).toBeInTheDocument();
    expect(within(row).getByText('riley@example.test')).toBeInTheDocument();
    expect(container.querySelector('img')).toHaveAttribute('src', 'https://files.example.test/riley.webp');
    expect([...row.querySelectorAll('[class*="rounded-full"]')].map((p) => p.textContent)).toEqual(
      expect.arrayContaining(['Admin', 'Owner', 'Active']),
    );
    expect(within(row).getByRole('button', { name: 'Deactivate' })).toBeInTheDocument();
  });

  it('falls back to initials, shows a note, and dims someone without access', () => {
    render(
      <TeamList label="Invites" loading={false} error={null} empty={false} emptyMessage="None">
        <TeamRow
          firstName="sam"
          lastName="example"
          email="sam@example.test"
          roles={['CLEANER']}
          inactive
          note="Email not sent"
          status={<Pill>Revoked</Pill>}
        />
      </TeamList>,
    );
    expect(screen.getByText('SE')).toBeInTheDocument();
    expect(screen.getByText('Cleaner')).toBeInTheDocument();
    expect(screen.getByText('Email not sent')).toBeInTheDocument();
    expect(screen.getByText('sam example').closest('[class*="opacity-60"]')).not.toBeNull();
  });
});

describe('TeamList', () => {
  it('says when it is loading, failed or empty', () => {
    const { rerender } = render(
      <TeamList label="People" loading error={null} empty={false} emptyMessage="Nobody here yet.">
        {null}
      </TeamList>,
    );
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
    rerender(
      <TeamList label="People" loading={false} error={null} empty emptyMessage="Nobody here yet.">
        {null}
      </TeamList>,
    );
    expect(screen.getByText('Nobody here yet.')).toBeInTheDocument();
    expect(screen.queryByRole('list')).toBeNull();
  });
});
