import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { Pill } from '../ui/pill';
import { TeamList, TeamRow } from './team-list';

describe('TeamList', () => {
  it('has Name, Role and Status column headings', () => {
    render(
      <TeamList label="People" loading={false} error={null} empty={false} emptyMessage="None">
        {null}
      </TeamList>,
    );
    const headings = screen.getAllByRole('columnheader').map((h) => h.textContent);
    expect(headings).toEqual(['Name', 'Role', 'Status', 'Actions']);
  });

  it('shows the photo and name with the email beneath, the roles under Role and the status under Status', () => {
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
    const table = screen.getByRole('table', { name: 'People' });
    const [nameCell, roleCell, statusCell, actionCell] = within(table).getAllByRole('cell');
    expect(nameCell).toHaveTextContent('Riley Fixture');
    expect(nameCell).toHaveTextContent('riley@example.test');
    expect(container.querySelector('img')).toHaveAttribute('src', 'https://files.example.test/riley.webp');
    expect(roleCell).toHaveTextContent('AdminOwner');
    expect(roleCell).toHaveClass('text-center');
    expect(statusCell).toHaveTextContent('Active');
    expect(statusCell).toHaveClass('text-center');
    expect(within(actionCell!).getByRole('button', { name: 'Deactivate' })).toBeInTheDocument();
  });

  it('falls back to initials, shows a note, dims someone without access, and marks no roles with a dash', () => {
    render(
      <TeamList label="Invites" loading={false} error={null} empty={false} emptyMessage="None">
        <TeamRow
          firstName="sam"
          lastName="example"
          email="sam@example.test"
          roles={[]}
          inactive
          note="Email not sent"
          status={<Pill>Revoked</Pill>}
        />
      </TeamList>,
    );
    expect(screen.getByText('SE')).toBeInTheDocument();
    expect(screen.getByText('Email not sent')).toBeInTheDocument();
    expect(screen.getAllByRole('cell')[1]).toHaveTextContent('—');
    expect(screen.getByText('sam example').closest('[class*="opacity-60"]')).not.toBeNull();
  });

  it('says when it is loading or empty', () => {
    const { rerender } = render(
      <TeamList label="People" loading error={null} empty={false} emptyMessage="Nobody here yet.">
        {null}
      </TeamList>,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Loading');
    rerender(
      <TeamList label="People" loading={false} error={null} empty emptyMessage="Nobody here yet.">
        {null}
      </TeamList>,
    );
    expect(screen.getByText('Nobody here yet.')).toBeInTheDocument();
  });
});
