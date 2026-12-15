import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ApiClient } from '@truhost/api-client';
import type { DamageReportDetail } from '@truhost/shared';
import type { ReactNode } from 'react';
import { ApiContext } from '../../lib/api-context';
import { DamageReportDialog } from './damage-report-dialog';
import { ReportDamageDialog } from './report-damage-dialog';

// Photos are resized in a canvas, which jsdom lacks: stand in for the upload-and-attach step.
const addDamagePhoto = vi.fn();
vi.mock('../../lib/damage-photo', () => ({
  DAMAGE_PHOTO_ACCEPT: 'image/jpeg',
  addDamagePhoto: (...args: unknown[]) => addDamagePhoto(...args),
}));

const ok = (data: unknown, status = 200) => Promise.resolve({ data, response: new Response(null, { status }) });

const REPORT: DamageReportDetail = {
  id: 'd1',
  property: { id: 'p1', name: 'Petersburg Retreat' },
  title: 'Burn mark on the counter',
  description: 'A pot burn mark.',
  severity: 'MODERATE',
  status: 'SUBMITTED',
  discoveredOn: '2026-10-04',
  estimatedCostCents: 40_000,
  claimReference: null,
  resolutionNote: null,
  booking: {
    id: 'b1',
    guestName: 'Jordan Guest',
    checkInDate: '2026-10-01',
    checkOutDate: '2026-10-04',
    channel: 'AIRBNB',
  },
  room: { id: 'r1', displayName: 'Kitchen' },
  reportedBy: { id: 'u2', firstName: 'Casey', lastName: 'Cleaner' },
  submittedAt: '2026-10-04T18:00:00.000Z',
  acknowledgedAt: null,
  claimFiledAt: null,
  resolvedAt: null,
  archivedAt: null,
  createdAt: '2026-10-04T17:00:00.000Z',
  photoCount: 1,
  coverThumbUrl: '/thumb.jpg',
  claimDeadline: '2099-10-18',
  can: { edit: false, addPhotos: true, submit: false, delete: false, manage: true, archive: true },
  photos: [
    {
      id: 'ph1',
      url: '/large.jpg',
      thumbUrl: '/thumb.jpg',
      expiresAt: '2026-10-04T19:00:00.000Z',
      uploadedBy: { id: 'u2', firstName: 'Casey', lastName: 'Cleaner' },
      createdAt: '2026-10-04T17:30:00.000Z',
    },
  ],
};

function renderWith(api: Partial<ApiClient>, ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <ApiContext.Provider value={api as ApiClient}>
      <QueryClientProvider client={client}>{ui}</QueryClientProvider>
    </ApiContext.Provider>,
  );
}

describe('report damage', () => {
  beforeEach(() => addDamagePhoto.mockReset());

  function fakeApi() {
    const posts: { path: string; body?: unknown }[] = [];
    const GET = vi.fn((path: string) =>
      ok(
        path === '/v1/properties/{id}/damage-report-stays'
          ? {
              items: [
                {
                  id: 'b1',
                  guestName: 'Jordan Guest',
                  checkInDate: '2026-10-01',
                  checkOutDate: '2026-10-04',
                  channel: 'AIRBNB',
                },
              ],
            }
          : { items: [{ id: 'r1', displayName: 'Kitchen' }] },
      ),
    );
    const POST = vi.fn((path: string, init?: { body?: unknown }) => {
      posts.push({ path, body: init?.body });
      if (path === '/v1/properties/{id}/damage-reports') return ok({ ...REPORT, status: 'DRAFT' }, 201);
      return ok(REPORT);
    });
    return { api: { GET, POST } as unknown as ApiClient, posts };
  }

  const photo = () => new File(['x'], 'sofa.jpg', { type: 'image/jpeg' });

  it('needs what’s damaged, a description and a photo', async () => {
    const { api, posts } = fakeApi();
    renderWith(api, <ReportDamageDialog open onOpenChange={() => undefined} properties={[{ id: 'p1', name: 'A' }]} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Send Report' }));
    expect(screen.getByText('Say what’s damaged')).toBeInTheDocument();
    expect(screen.getByText('Describe the damage')).toBeInTheDocument();
    expect(screen.getByText('Add at least one photo of the damage')).toBeInTheDocument();
    expect(posts).toEqual([]);
  });

  it('saves a draft blaming the likely stay, uploads the photos, then sends it', async () => {
    const { api, posts } = fakeApi();
    addDamagePhoto.mockResolvedValue(REPORT);
    const onOpenChange = vi.fn();
    renderWith(api, <ReportDamageDialog open onOpenChange={onOpenChange} properties={[{ id: 'p1', name: 'A' }]} />);
    const user = userEvent.setup();
    // The questions it asks, and no hint under the cost.
    expect(await screen.findByLabelText(/What’s Damaged\?/)).toBeInTheDocument();
    expect(screen.getByLabelText(/What Happened\?/)).toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'Severity' })).toBeInTheDocument();
    expect(screen.getByText('Severity?')).toBeInTheDocument();
    expect(screen.getByText(/Discovered On\?/)).toBeInTheDocument();
    expect(screen.getByText(/^Where\?/)).toBeInTheDocument();
    expect(screen.getByText(/Estimated Cost of Repair\? \(Optional\)/)).toBeInTheDocument();
    expect(screen.queryByText(/to repair or replace it/)).toBeNull();
    await user.type(await screen.findByLabelText(/What’s Damaged/), 'Burn mark on the counter');
    await user.type(screen.getByLabelText(/What Happened/), 'A pot burn mark.');
    await user.click(screen.getByRole('radio', { name: /Severe/ }));
    await user.type(screen.getByPlaceholderText('$0.00'), '400');
    await user.upload(screen.getByLabelText('Add Photos'), [photo(), photo()]);
    // The most recent stay is picked until someone changes it.
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: /Which Booking\?/ })).toHaveTextContent(
        'Jordan Guest · Oct 1 → Oct 4 · Airbnb',
      ),
    );
    await user.click(screen.getByRole('button', { name: 'Send Report' }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(posts[0]).toMatchObject({
      path: '/v1/properties/{id}/damage-reports',
      body: {
        title: 'Burn mark on the counter',
        severity: 'SEVERE',
        bookingId: 'b1',
        estimatedCostCents: 40_000,
        cleanId: null,
      },
    });
    expect(addDamagePhoto).toHaveBeenCalledTimes(2);
    expect(posts.at(-1)?.path).toBe('/v1/damage-reports/{id}/submit');
  });

  it('links a report made from a clean’s checklist to that clean', async () => {
    const { api, posts } = fakeApi();
    addDamagePhoto.mockResolvedValue(REPORT);
    renderWith(
      api,
      <ReportDamageDialog open onOpenChange={() => undefined} properties={[{ id: 'p1', name: 'A' }]} cleanId="c1" />,
    );
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText(/What’s Damaged/), 'Cracked mirror');
    await user.type(screen.getByLabelText(/What Happened/), 'A crack across the bathroom mirror.');
    await user.upload(screen.getByLabelText('Add Photos'), [photo()]);
    await user.click(screen.getByRole('button', { name: 'Send Report' }));
    await waitFor(() => expect(posts.at(-1)?.path).toBe('/v1/damage-reports/{id}/submit'));
    expect(posts[0]).toMatchObject({ path: '/v1/properties/{id}/damage-reports', body: { cleanId: 'c1' } });
  });

  it('carries on from where it stopped when a photo fails, without a second draft', async () => {
    const { api, posts } = fakeApi();
    const failed = Object.assign(new Error('The upload failed.'), { name: 'UploadError' });
    addDamagePhoto.mockResolvedValueOnce(REPORT).mockRejectedValueOnce(failed);
    renderWith(api, <ReportDamageDialog open onOpenChange={() => undefined} properties={[{ id: 'p1', name: 'A' }]} />);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText(/What’s Damaged/), 'Broken lamp');
    await user.type(screen.getByLabelText(/What Happened/), 'Cracked base.');
    await user.upload(screen.getByLabelText('Add Photos'), [photo(), photo()]);
    await user.click(screen.getByRole('button', { name: 'Send Report' }));
    expect(await screen.findByText('The upload failed.')).toBeInTheDocument();

    addDamagePhoto.mockResolvedValue(REPORT);
    await user.click(screen.getByRole('button', { name: 'Try Sending Again' }));
    await waitFor(() => expect(posts.at(-1)?.path).toBe('/v1/damage-reports/{id}/submit'));
    expect(posts.filter((p) => p.path === '/v1/properties/{id}/damage-reports')).toHaveLength(1);
    expect(addDamagePhoto).toHaveBeenCalledTimes(3); // the first photo once, the second twice
  });
});

describe('a damage report', () => {
  it('shows its photos, the stay, the claim window and the admin’s next step', async () => {
    const POST = vi.fn(() => ok({ ...REPORT, status: 'ACKNOWLEDGED' }));
    renderWith(
      { GET: vi.fn(() => ok(REPORT)), POST } as unknown as ApiClient,
      <DamageReportDialog reportId="d1" open onOpenChange={() => undefined} />,
    );
    expect(await screen.findByRole('link', { name: 'Open photo 1 full size' })).toHaveAttribute('href', '/large.jpg');
    // Still open: it can't be deleted until it is resolved.
    expect(screen.queryByRole('button', { name: /^Delete/ })).not.toBeInTheDocument();
    expect(screen.getByText(/Jordan Guest · Oct 1 → Oct 4 · Airbnb/)).toBeInTheDocument();
    expect(screen.getByText(/File the AirCover claim by Oct 18/)).toBeInTheDocument();
    expect(screen.getByText('$400.00')).toBeInTheDocument();
    // Under the property's name: what's damaged and the description, each with its heading.
    expect(screen.getByRole('dialog', { name: 'Petersburg Retreat' })).toBeInTheDocument();
    // Status and severity sit beside the property's name, without becoming part of it.
    const heading = screen.getByRole('heading', { name: 'Petersburg Retreat' });
    expect(heading.parentElement).toHaveTextContent('Petersburg RetreatReportedModerate');
    expect(screen.getByText('What’s Damaged').nextElementSibling).toHaveTextContent('Burn mark on the counter');
    expect(screen.getByText('Description').nextElementSibling).toHaveTextContent('A pot burn mark.');
    const next = screen.getByRole('region', { name: 'Next Step' });
    await userEvent.type(within(next).getByLabelText(/Claim Reference/), 'HMX123');
    await userEvent.click(within(next).getByRole('button', { name: 'Mark Claim Filed' }));
    expect(POST).toHaveBeenCalledWith('/v1/damage-reports/{id}/status', {
      params: { path: { id: 'd1' } },
      body: { status: 'CLAIM_FILED', claimReference: 'HMX123' },
    });
  });

  it('lets its reporter delete an unsent report, after asking', async () => {
    const DELETE = vi.fn(() => ok(undefined));
    const onOpenChange = vi.fn();
    const draft = {
      ...REPORT,
      status: 'DRAFT',
      submittedAt: null,
      can: { edit: true, addPhotos: true, submit: true, delete: true, manage: false },
    };
    renderWith(
      { GET: vi.fn(() => ok(draft)), DELETE } as unknown as ApiClient,
      <DamageReportDialog reportId="d1" open onOpenChange={onOpenChange} />,
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Draft' }));
    // Asked first: keeping it changes nothing.
    await userEvent.click(
      within(screen.getByRole('group', { name: 'Delete this draft?' })).getByRole('button', { name: 'Keep Draft' }),
    );
    expect(DELETE).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Send Report' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Delete Draft' }));
    await userEvent.click(
      within(screen.getByRole('group', { name: 'Delete this draft?' })).getByRole('button', { name: 'Delete Draft' }),
    );
    expect(DELETE).toHaveBeenCalledWith('/v1/damage-reports/{id}', { params: { path: { id: 'd1' } } });
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it('lets an admin delete a resolved report, after saying what that means', async () => {
    const DELETE = vi.fn(() => ok(undefined));
    const onOpenChange = vi.fn();
    const resolved = {
      ...REPORT,
      status: 'RESOLVED',
      resolvedAt: '2026-10-20T17:00:00.000Z',
      can: { edit: false, addPhotos: false, submit: false, delete: true, manage: true },
    };
    renderWith(
      { GET: vi.fn(() => ok(resolved)), DELETE } as unknown as ApiClient,
      <DamageReportDialog reportId="d1" open onOpenChange={onOpenChange} />,
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Report' }));
    const ask = screen.getByRole('group', { name: 'Delete this report?' });
    expect(within(ask).getByText(/for the owner and the cleaner too/)).toBeInTheDocument();
    expect(DELETE).not.toHaveBeenCalled();
    await userEvent.click(within(ask).getByRole('button', { name: 'Keep Report' }));
    expect(screen.queryByRole('group', { name: 'Delete this report?' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Delete Report' }));
    await userEvent.click(
      within(screen.getByRole('group', { name: 'Delete this report?' })).getByRole('button', {
        name: 'Delete Report',
      }),
    );
    expect(DELETE).toHaveBeenCalledWith('/v1/damage-reports/{id}', { params: { path: { id: 'd1' } } });
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it('offers no Delete on a resolved report to someone who can’t (its cleaner), or on one still open', async () => {
    renderWith(
      {
        GET: vi.fn(() =>
          ok({
            ...REPORT,
            status: 'RESOLVED',
            can: { edit: false, addPhotos: false, submit: false, delete: false, manage: false },
          }),
        ),
      } as unknown as ApiClient,
      <DamageReportDialog reportId="d1" open onOpenChange={() => undefined} />,
    );
    await screen.findByRole('link', { name: 'Open photo 1 full size' });
    expect(screen.queryByRole('button', { name: /^Delete/ })).not.toBeInTheDocument();
  });

  it('gives no next step to someone who can’t manage it (an owner)', async () => {
    renderWith(
      {
        GET: vi.fn(() =>
          ok({
            ...REPORT,
            can: { edit: false, addPhotos: false, submit: false, delete: false, manage: false, archive: false },
          }),
        ),
      } as unknown as ApiClient,
      <DamageReportDialog reportId="d1" open onOpenChange={() => undefined} />,
    );
    await screen.findByRole('link', { name: 'Open photo 1 full size' });
    // A sent report is kept: nobody is offered Delete.
    expect(screen.queryByRole('button', { name: 'Delete Draft' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Next Step' })).not.toBeInTheDocument();
    expect(screen.queryByText('Add Photos')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Archive' })).not.toBeInTheDocument();
  });

  it('lets an admin archive a sent report and undo it, without closing', async () => {
    const onOpenChange = vi.fn();
    let current = REPORT;
    const POST = vi.fn((path: string) => {
      current = { ...REPORT, archivedAt: path.endsWith('/archive') ? '2026-10-05T10:00:00.000Z' : null };
      return ok(current);
    });
    renderWith(
      { GET: vi.fn(() => ok(current)), POST } as unknown as ApiClient,
      <DamageReportDialog reportId="d1" open onOpenChange={onOpenChange} />,
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Archive' }));
    expect(POST).toHaveBeenCalledWith('/v1/damage-reports/{id}/archive', { params: { path: { id: 'd1' } } });
    // Still open on it: marked Archived, with the way back.
    expect(await screen.findByRole('button', { name: 'Unarchive' })).toBeInTheDocument();
    expect(screen.getByText(/It’s out of every list, and under Archived on the Damage page/)).toBeInTheDocument();
    const heading = screen.getByRole('heading', { name: 'Petersburg Retreat' });
    expect(heading.parentElement).toHaveTextContent('Archived');
    expect(onOpenChange).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Unarchive' }));
    expect(POST).toHaveBeenLastCalledWith('/v1/damage-reports/{id}/unarchive', { params: { path: { id: 'd1' } } });
    expect(await screen.findByRole('button', { name: 'Archive' })).toBeInTheDocument();
  });
});
