import { describe, expect, it } from 'vitest';
import { claimNote, claimWindow, damageTimeline } from './damage';

describe('claim window', () => {
  const r = (claimDeadline: string | null, status: 'SUBMITTED' | 'CLAIM_FILED' = 'SUBMITTED') => ({
    claimDeadline,
    status,
  });
  it.each([
    ['2026-10-18', '2026-10-14', '4 days to claim', false, false],
    ['2026-10-17', '2026-10-14', '3 days to claim', true, false],
    ['2026-10-15', '2026-10-14', '1 day to claim', true, false],
    ['2026-10-14', '2026-10-14', 'Last day to claim', true, false],
    ['2026-10-13', '2026-10-14', 'Claim window closed', false, true],
  ])('deadline %s on %s: %s', (deadline, today, label, urgent, closed) => {
    expect(claimWindow(r(deadline), today)).toEqual({ label, urgent, closed });
  });

  it('says nothing without a deadline, or once the claim is filed', () => {
    expect(claimWindow(r(null), '2026-10-14')).toBeNull();
    expect(claimWindow(r('2026-10-18', 'CLAIM_FILED'), '2026-10-14')).toBeNull();
  });
});

describe('timeline', () => {
  it('lists the steps with when each was reached', () => {
    const steps = damageTimeline({
      submittedAt: '2026-10-04T18:00:00.000Z',
      acknowledgedAt: '2026-10-05T09:00:00.000Z',
      claimFiledAt: null,
      resolvedAt: null,
    });
    expect(steps.map((s) => [s.label, s.at !== null])).toEqual([
      ['Reported', true],
      ['Acknowledged', true],
      ['Claim filed', false],
      ['Resolved', false],
    ]);
  });
});

describe('claim note', () => {
  const stay = { id: 'b1', guestName: null, checkInDate: '2026-10-01', checkOutDate: '2026-10-04', channel: 'AIRBNB' };
  const r = (over: Partial<Parameters<typeof claimNote>[0]>): Parameters<typeof claimNote>[0] => ({
    claimDeadline: '2026-10-18',
    status: 'SUBMITTED',
    booking: stay as Parameters<typeof claimNote>[0]['booking'],
    ...over,
  });

  it.each([
    ['an open window', r({}), '2026-10-10', { label: '8 days to claim', tone: 'open' }],
    ['a window about to close', r({}), '2026-10-16', { label: '2 days to claim', tone: 'urgent' }],
    ['a closed window', r({}), '2026-10-20', { label: 'Claim window closed', tone: 'quiet' }],
    ['a filed claim', r({ status: 'CLAIM_FILED' }), '2026-10-10', { label: 'Waiting on the outcome', tone: 'quiet' }],
    ['a resolved report', r({ status: 'RESOLVED' }), '2026-10-10', { label: 'Closed', tone: 'quiet' }],
    [
      'a stay with no deadline',
      r({ claimDeadline: null }),
      '2026-10-10',
      { label: 'No claim deadline', tone: 'quiet' },
    ],
    ['no stay', r({ claimDeadline: null, booking: null }), '2026-10-10', { label: 'No stay linked', tone: 'quiet' }],
  ] as const)('%s', (_name, report, today, note) => {
    expect(claimNote(report, today)).toEqual(note);
  });
});
