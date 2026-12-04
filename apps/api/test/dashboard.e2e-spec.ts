import { createTestApp, type TestApp } from './support/app.js';
import { resetDb } from './support/db.js';
import { seedWorld, type World } from './support/world.js';

/**
 * Fixture recap: each property has a Nov 10→13 stay (gross $510.00, cleaning fee $90.00) and a $41.99 owner-borne
 * expense with a receipt. A is on TruPlan (22%) since 2026-01; B has no plan. The clock defaults to
 * 2026-11-20 (Vancouver).
 */
describe('admin dashboard', () => {
  let t: TestApp;
  let w: World;

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(() => t.close());
  beforeEach(async () => {
    t.clock.reset();
    await resetDb(t.prisma);
    w = await seedWorld(t.prisma);
    // Keep the fixture invite fresh relative to the fixed clock unless a test says otherwise.
    await t.prisma.invite.update({
      where: { id: w.pendingInviteId },
      data: { createdAt: new Date('2026-11-19T00:00:00Z') },
    });
  });

  const dash = (query: string) => t.as('admin').get(`/v1/dashboard?${query}`).expect(200);
  const book = (body: object, propertyId = w.propertyA.id) =>
    t
      .as('admin')
      .post(`/v1/properties/${propertyId}/bookings`, { channel: 'AIRBNB', ...body })
      .expect(201);

  it('shows the current month as month to date, without a comparison', async () => {
    const { body } = await dash('month=2026-11');
    expect(body).toMatchObject({
      month: '2026-11',
      today: '2026-11-20',
      period: 'MONTH_TO_DATE',
      scope: { propertyId: null, propertyCount: 2 },
      comparison: null,
      noComparisonReason: 'MONTH_NOT_ENDED',
      kpis: {
        grossCents: 102_000,
        stays: 2,
        incompleteBookings: 0,
        managementFeeCents: 11_220,
        feeRatesBps: [2200],
        nightsBooked: 6,
        availableNights: 60,
        occupancyBps: 1000,
        avgNightlyEarningsCents: 17_000,
      },
      breakdown: {
        grossCents: 102_000,
        managementFeeCents: 11_220,
        ownerExpensesCents: 8_398,
        netToOwnersCents: 82_382,
        cleaningFeesCents: 18_000,
      },
    });
    expect(
      body.properties.map((p: { name: string; hasPlan: boolean; feeRateBps: number | null }) => [
        p.name,
        p.hasPlan,
        p.feeRateBps,
      ]),
    ).toEqual([
      ['Property A', true, 2200],
      ['Property B', false, null],
    ]);
  });

  it('gives the KPI charts their series, computed from the records', async () => {
    // Fixture: A and B each have Nov 10–13 (3 nights, owner gross 51000, so 17000 a night); only A has a plan (22%).
    await book({
      checkInDate: '2026-11-15',
      checkOutDate: '2026-11-16',
      payoutCents: 30_000,
      guestCleaningFeeCents: 0,
    });
    await book({ checkInDate: '2026-11-20', checkOutDate: '2026-11-22', kind: 'OWNER_STAY' }, w.propertyB.id);
    await book({ checkInDate: '2026-11-25', checkOutDate: '2026-11-27' }); // no payout yet

    const { kpis } = (await dash('month=2026-11')).body;
    expect(kpis).toMatchObject({
      grossCents: 132_000,
      managementFeeCents: 17_820, // 22% of A's 81000
      feeShareBps: 1350, // 17820 / 132000
      nightlyLowCents: 17_000,
      nightlyHighCents: 30_000,
    });
    // Each stay's dates and gross in check-in order; the unpaid stay has no segment yet.
    type Stay = { propertyId: string; checkInDate: string; checkOutDate: string; grossCents: number };
    const stays: Stay[] = kpis.grossByStay;
    expect(stays.map((s) => [s.checkInDate, s.checkOutDate, s.grossCents])).toEqual([
      ['2026-11-10', '2026-11-13', 51_000],
      ['2026-11-10', '2026-11-13', 51_000],
      ['2026-11-15', '2026-11-16', 30_000],
    ]);
    expect(new Set(stays.slice(0, 2).map((s) => s.propertyId))).toEqual(new Set([w.propertyA.id, w.propertyB.id]));
    expect(stays[2]!.propertyId).toBe(w.propertyA.id);
    expect(stays.reduce((n, s) => n + s.grossCents, 0)).toBe(kpis.grossCents);
    expect(kpis.nightsByDay).toHaveLength(30);
    const day = (n: number) => kpis.nightsByDay[n - 1];
    expect([day(1), day(10), day(12), day(13), day(15), day(20), day(21), day(22), day(25)]).toEqual([
      { booked: 0, available: 2 },
      { booked: 2, available: 2 },
      { booked: 2, available: 2 },
      { booked: 0, available: 2 },
      { booked: 1, available: 2 },
      { booked: 0, available: 1 }, // B's owner stay can't be sold
      { booked: 0, available: 1 },
      { booked: 0, available: 2 },
      { booked: 1, available: 2 }, // booked even before its payout is entered
    ]);
    const booked = kpis.nightsByDay.reduce((n: number, d: { booked: number }) => n + d.booked, 0);
    const available = kpis.nightsByDay.reduce((n: number, d: { available: number }) => n + d.available, 0);
    expect([booked, available]).toEqual([kpis.nightsBooked, kpis.availableNights]);
  });

  it('has empty chart series when nothing is booked', async () => {
    const { kpis } = (await dash('month=2026-12')).body;
    expect(kpis).toMatchObject({
      grossByStay: [],
      feeShareBps: null,
      nightlyLowCents: null,
      nightlyHighCents: null,
    });
    expect(kpis.nightsByDay).toHaveLength(31);
    expect(
      kpis.nightsByDay.every((d: { booked: number; available: number }) => d.booked === 0 && d.available === 2),
    ).toBe(true);
  });

  it('compares a complete month with a complete, planned, fully entered previous month', async () => {
    t.clock.set('2026-12-15T20:00:00Z');
    await book({
      checkInDate: '2026-10-01',
      checkOutDate: '2026-10-04',
      payoutCents: 30_000,
      guestCleaningFeeCents: 0,
    });
    const { body } = await dash(`month=2026-11&propertyId=${w.propertyA.id}`);
    expect(body.period).toBe('COMPLETE');
    expect(body.noComparisonReason).toBeNull();
    expect(body.comparison).toEqual({
      month: '2026-10',
      grossCents: { previous: 30_000, changeBps: 7_000 }, // 51000 vs 30000: +70%
      managementFeeCents: { previous: 6_600, changeBps: 7_000 },
      nightsBooked: { previous: 3, changeBps: 0 },
      occupancyBps: { previous: 968, changeBps: 32 }, // 10.00% vs 9.68%: +0.32 points
      avgNightlyEarningsCents: { previous: 10_000, changeBps: 7_000 },
    });
  });

  it('withholds the comparison when a property had no plan in the previous month', async () => {
    t.clock.set('2026-12-15T20:00:00Z');
    expect((await dash('month=2026-11')).body).toMatchObject({
      comparison: null,
      noComparisonReason: 'NO_PLAN_IN_PREVIOUS_MONTH',
    });
  });

  it('withholds the comparison when the previous month has stays waiting on a payout', async () => {
    t.clock.set('2026-12-15T20:00:00Z');
    await book({ checkInDate: '2026-10-05', checkOutDate: '2026-10-07' });
    expect((await dash(`month=2026-11&propertyId=${w.propertyA.id}`)).body).toMatchObject({
      comparison: null,
      noComparisonReason: 'PREVIOUS_MONTH_INCOMPLETE',
    });
  });

  it('treats future months as upcoming', async () => {
    expect((await dash('month=2027-01')).body).toMatchObject({
      period: 'UPCOMING',
      noComparisonReason: 'MONTH_NOT_ENDED',
    });
  });

  it('lists what needs attention: missing payouts and receipts, missing plans, stale invites', async () => {
    const stay = (await book({ checkInDate: '2026-11-15', checkOutDate: '2026-11-17' })).body;
    // Not yet due: checks in after today.
    await book({ checkInDate: '2026-11-25', checkOutDate: '2026-11-27' });
    const expense = (
      await t
        .as('admin')
        .post(`/v1/properties/${w.propertyA.id}/expenses`, {
          category: 'SUPPLIES',
          incurredOn: '2026-11-18',
          description: 'Coffee pods',
          amountCents: 2_499,
        })
        .expect(201)
    ).body;
    await t.prisma.invite.update({
      where: { id: w.pendingInviteId },
      data: { createdAt: new Date('2026-11-01T00:00:00Z') },
    });

    const { body } = await dash('month=2026-11');
    expect(body.attention.total).toBe(4);
    expect(body.attention.counts).toEqual({ PAYOUT_MISSING: 1, RECEIPT_MISSING: 1, NO_PLAN: 1, INVITE_PENDING: 1 });
    expect(body.attention.items.map((i: { kind: string; id: string }) => [i.kind, i.id])).toEqual([
      ['PAYOUT_MISSING', stay.id],
      ['RECEIPT_MISSING', expense.id],
      ['NO_PLAN', w.propertyB.id],
      ['INVITE_PENDING', w.pendingInviteId],
    ]);
    expect(body.attention.items[1].detail).toContain('$24.99');

    // Scoped to B: only B's missing plan; the invite is for a cleaner of A.
    const scoped = await dash(`month=2026-11&propertyId=${w.propertyB.id}`);
    expect(scoped.body.attention.items.map((i: { kind: string }) => i.kind)).toEqual(['NO_PLAN']);
  });

  it('lists at most ten of each kind that needs attention, and counts them all', async () => {
    // Twelve October stays waiting on payout (one night each, back to back), then one missing receipt.
    for (let i = 0; i < 12; i++) {
      const day = (n: number) => `2026-10-${String(n).padStart(2, '0')}`;
      await book({ checkInDate: day(1 + i), checkOutDate: day(2 + i) }, w.propertyB.id);
    }
    await t
      .as('admin')
      .post(`/v1/properties/${w.propertyA.id}/expenses`, {
        category: 'SUPPLIES',
        incurredOn: '2026-11-18',
        description: 'Coffee pods',
        amountCents: 2_499,
      })
      .expect(201);

    const { body } = await dash('month=2026-11');
    expect(body.attention.counts).toMatchObject({ PAYOUT_MISSING: 12, RECEIPT_MISSING: 1 });
    expect(body.attention.total).toBe(12 + 1 + body.attention.counts.NO_PLAN + body.attention.counts.INVITE_PENDING);
    const kinds = body.attention.items.map((i: { kind: string }) => i.kind);
    // Ten payouts, and the receipt is still listed after them.
    expect(kinds.filter((k: string) => k === 'PAYOUT_MISSING')).toHaveLength(10);
    expect(kinds).toContain('RECEIPT_MISSING');
  });

  it('lists the next 14 days of check-ins and check-outs, check-outs first on the same day', async () => {
    await book({ checkInDate: '2026-11-21', checkOutDate: '2026-11-24' });
    await book({ checkInDate: '2026-11-24', checkOutDate: '2026-11-26' });
    await book({ checkInDate: '2026-11-30', checkOutDate: '2026-12-06' }); // checkout after the window
    await book({ kind: 'OWNER_STAY', checkInDate: '2026-11-20', checkOutDate: '2026-11-22' }, w.propertyB.id);
    await book({ kind: 'BLOCK', checkInDate: '2026-11-27', checkOutDate: '2026-11-29' }, w.propertyB.id);
    await book({ checkInDate: '2026-12-04', checkOutDate: '2026-12-05' }, w.propertyB.id); // starts on the window's end

    const { body } = await dash('month=2026-11');
    expect(
      body.upcoming.items.map(
        (e: { date: string; type: string; propertyName: string }) => `${e.date} ${e.type} ${e.propertyName}`,
      ),
    ).toEqual([
      '2026-11-20 CHECK_IN Property B',
      '2026-11-21 CHECK_IN Property A',
      '2026-11-22 CHECK_OUT Property B',
      '2026-11-24 CHECK_OUT Property A',
      '2026-11-24 CHECK_IN Property A',
      '2026-11-26 CHECK_OUT Property A',
      '2026-11-30 CHECK_IN Property A',
    ]);
    expect(body.upcoming.total).toBe(7);
  });

  it('caps coming up at 8 items but reports the total', async () => {
    for (let d = 21; d <= 29; d += 2) {
      await book({ checkInDate: `2026-11-${d}`, checkOutDate: `2026-11-${d + 1}` });
    }
    const { body } = await dash('month=2026-11');
    expect(body.upcoming.total).toBe(10);
    expect(body.upcoming.items).toHaveLength(8);
  });

  it('scopes to one property, including an archived one, and 404s an unknown one', async () => {
    await t.as('admin').post(`/v1/properties/${w.propertyB.id}/archive`).expect(200);
    expect((await dash('month=2026-11')).body.scope.propertyCount).toBe(1);
    const archived = await dash(`month=2026-11&propertyId=${w.propertyB.id}`);
    expect(archived.body.properties).toMatchObject([{ id: w.propertyB.id, archived: true }]);
    await t.as('admin').get('/v1/dashboard?month=2026-11&propertyId=00000000-0000-7000-8000-000000000000').expect(404);
  });

  describe('year to date', () => {
    const year = (query: string) => t.as('admin').get(`/v1/dashboard/year?${query}`).expect(200);
    /** When the fixture's properties were added (they're created at the real time the test runs). */
    const added = (iso: string, ids = [w.propertyA.id, w.propertyB.id]) =>
      t.prisma.property.updateMany({ where: { id: { in: ids } }, data: { createdAt: new Date(iso) } });
    // Unless a test says otherwise, both were added well before 2026, so the year runs from January.
    beforeEach(() => added('2025-06-01T19:00:00Z'));

    it('adds up January through the chosen month, recombining rates from their parts', async () => {
      // On top of the fixture's two November stays: an October stay at A (TruPlan 22%), $600 payout, $90 cleaning.
      await book({
        checkInDate: '2026-10-05',
        checkOutDate: '2026-10-08',
        payoutCents: 60_000,
        guestCleaningFeeCents: 9_000,
      });

      const { body } = await year('through=2026-11');
      expect(body.year).toBe(2026);
      expect(body.months.map((m: { month: string }) => m.month)).toEqual([
        '2026-01',
        '2026-02',
        '2026-03',
        '2026-04',
        '2026-05',
        '2026-06',
        '2026-07',
        '2026-08',
        '2026-09',
        '2026-10',
        '2026-11',
      ]);
      const october = body.months[9];
      expect(october).toMatchObject({
        period: 'COMPLETE',
        grossCents: 51_000,
        managementFeeCents: 11_220,
        nightsBooked: 3,
      });
      expect(body.months[10]).toMatchObject({
        period: 'MONTH_TO_DATE',
        grossCents: 102_000,
        managementFeeCents: 11_220,
      });
      // Nights available: Jan–Nov is 334 days, at two properties.
      expect(body.totals).toEqual({
        grossCents: 153_000,
        managementFeeCents: 22_440,
        ownerExpensesCents: 8_398,
        netToOwnersCents: 122_162,
        cleaningFeesCents: 27_000,
        stays: 3,
        incompleteBookings: 0,
        nightsBooked: 9,
        availableNights: 668,
        occupancyBps: 135, // 9 / 668, half up
        avgNightlyEarningsCents: 17_000, // $1,530 over 9 complete nights
        completeNights: 9,
        feeShareBps: 1467, // $224.40 of $1,530, half up
      });
    });

    it('stops at the chosen month, scopes to one property, and 404s an unknown one', async () => {
      const feb = await year('through=2026-02');
      expect(feb.body.months).toHaveLength(2);
      expect(feb.body.totals.grossCents).toBe(0);
      expect(feb.body.totals.occupancyBps).toBe(0);

      const b = await year(`through=2026-11&propertyId=${w.propertyB.id}`);
      expect(b.body.totals).toMatchObject({ grossCents: 51_000, managementFeeCents: 0, availableNights: 334 });

      await t
        .as('admin')
        .get('/v1/dashboard/year?through=2026-11&propertyId=0192f5e0-0000-7000-8000-00000000dead')
        .expect(404);
    });

    it('starts when the properties were added, or at their first booking or expense if that came first', async () => {
      // Added in mid-September (Vancouver time); the fixture's stays and expenses are all in November.
      await added('2026-09-15T19:00:00Z');
      const sept = await year('through=2026-11');
      expect(sept.body.since).toBe('2026-09-15');
      expect(sept.body.months.map((m: { month: string }) => m.month)).toEqual(['2026-09', '2026-10', '2026-11']);
      // Only the months shown count: nights available from September 1 (91 days), at two properties.
      expect(sept.body.totals).toMatchObject({ grossCents: 102_000, availableNights: 182 });

      // A July stay entered afterwards (history from before the property was added) moves the start back to it.
      await book({
        checkInDate: '2026-07-03',
        checkOutDate: '2026-07-05',
        payoutCents: 40_000,
        guestCleaningFeeCents: 5_000,
      });
      const july = await year('through=2026-11');
      expect(july.body.since).toBe('2026-07-03');
      expect(july.body.months[0]).toMatchObject({ month: '2026-07', grossCents: 35_000 });
      expect(july.body.months).toHaveLength(5);

      // Each property starts on its own: B has nothing before its September start.
      const b = await year(`through=2026-11&propertyId=${w.propertyB.id}`);
      expect(b.body.since).toBe('2026-09-15');
      expect(b.body.months[0].month).toBe('2026-09');

      // A year (or a span) wholly before the start has no months, and nothing to add up.
      const before = await year('through=2025-12');
      expect(before.body.months).toEqual([]);
      expect(before.body.totals).toMatchObject({ grossCents: 0, nightsBooked: 0, availableNights: 0 });
      expect((await year('through=2026-06')).body.months).toEqual([]);
    });
  });

  it('has empty, zero-filled sections with no properties', async () => {
    await resetDb(t.prisma);
    await t.prisma.user.create({
      data: {
        email: 'solo@example.test',
        firstName: 'Solo',
        lastName: 'Admin',
        staffRole: 'ADMIN',
        status: 'ACTIVE',
        clerkUserId: 'solo',
      },
    });
    const { body } = await t.as('solo').get('/v1/dashboard?month=2026-11').expect(200);
    expect(body).toMatchObject({
      scope: { propertyCount: 0 },
      kpis: { grossCents: 0, nightsBooked: 0, occupancyBps: null, avgNightlyEarningsCents: null },
      noComparisonReason: 'NO_PROPERTIES',
      properties: [],
      attention: {
        total: 0,
        counts: { PAYOUT_MISSING: 0, RECEIPT_MISSING: 0, NO_PLAN: 0, INVITE_PENDING: 0 },
        items: [],
      },
      upcoming: { total: 0, items: [] },
    });
  });
});
