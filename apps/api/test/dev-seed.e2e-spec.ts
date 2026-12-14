import {
  SEED_PROPERTIES,
  refreshSampleReceipts,
  seedTestAccounts,
  type TestAccounts,
  type SeedIdentity,
  type SeedServices,
} from '../src/dev-seed/test-accounts.js';
import { FILE_STORAGE, type FileStorage } from '../src/files/storage.js';
import { StatementsService } from '../src/statements/statements.service.js';
import { createTestApp, type TestApp } from './support/app.js';
import { resetDb } from './support/db.js';
import { seedWorld } from './support/world.js';

/** Made-up test accounts (each developer's real ones live in their own apps/api/.env). */
const ACCOUNTS: TestAccounts = {
  owner: { email: 'seed+owner+clerk_test@example.test', firstName: 'Test', lastName: 'Owner' },
  cleaner: { email: 'seed+cleaner+clerk_test@example.test', firstName: 'Test', lastName: 'Cleaner' },
};

/** Stands in for Clerk: the sign-in id is derived from the email, as a stable fake. */
const identity: SeedIdentity = {
  ensureUser: async ({ email }) => (email.includes('+owner') ? 'seed-owner' : 'seed-cleaner'),
};

describe('dev seed: local test accounts', () => {
  let t: TestApp;
  const now = new Date('2026-10-09T18:00:00Z');

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(() => t.close());
  beforeEach(async () => {
    await resetDb(t.prisma);
    await seedWorld(t.prisma);
  });

  const counts = async () => ({
    users: await t.prisma.user.count(),
    properties: await t.prisma.property.count(),
    memberships: await t.prisma.membership.count(),
    bookings: await t.prisma.booking.count(),
    expenses: await t.prisma.expense.count(),
    plans: await t.prisma.propertyPlan.count(),
  });

  it('signs the owner and cleaner in to their own two properties, with figures for the owner', async () => {
    await seedTestAccounts(t.prisma, identity, ACCOUNTS, now);
    const owner = await t.as('seed-owner').get('/v1/me').expect(200);
    expect(owner.body).toMatchObject({ email: ACCOUNTS.owner.email, staffRole: null });
    expect(owner.body.memberships.map((m: { role: string }) => m.role)).toEqual(['OWNER', 'OWNER']);

    const cleaner = await t.as('seed-cleaner').get('/v1/properties').expect(200);
    expect(cleaner.body.items.map((p: { id: string }) => p.id).sort()).toEqual(SEED_PROPERTIES.map((p) => p.id).sort());

    const [seaside] = SEED_PROPERTIES;
    const summary = await t.as('seed-owner').get(`/v1/properties/${seaside.id}/summary?month=2026-09`).expect(200);
    expect(summary.body.grossCents).toBeGreaterThan(0);
    expect(summary.body.nightsBooked).toBe(16);
    const property = await t.prisma.property.findUniqueOrThrow({ where: { id: seaside.id } });
    expect(property.defaultCleanerId).toBe(
      (await t.prisma.user.findUniqueOrThrow({ where: { clerkUserId: 'seed-cleaner' } })).id,
    );
  });

  it('is idempotent, and a later run only adds the new month', async () => {
    await seedTestAccounts(t.prisma, identity, ACCOUNTS, now);
    const first = await counts();
    await seedTestAccounts(t.prisma, identity, ACCOUNTS, now);
    expect(await counts()).toEqual(first);

    await seedTestAccounts(t.prisma, identity, ACCOUNTS, new Date('2026-11-09T18:00:00Z'));
    const later = await counts();
    expect(later.bookings - first.bookings).toBe(8); // December: four stays at each property
    expect({ ...later, bookings: 0, expenses: 0 }).toEqual({ ...first, bookings: 0, expenses: 0 });
    // Seven guest stays a month (Cedar's second stay is an owner stay). November's were pending in October's run and
    // stay as entered (the seed never edits a booking), so November and December are both pending.
    expect(
      await t.prisma.booking.count({
        where: { externalId: { startsWith: 'seed-' }, payoutCents: null, kind: 'GUEST' },
      }),
    ).toBe(14);
  });

  it('dates no expense after today', async () => {
    await seedTestAccounts(t.prisma, identity, ACCOUNTS, now);
    const seeded = { propertyId: { in: SEED_PROPERTIES.map((p) => p.id) } };
    expect(
      await t.prisma.expense.count({ where: { ...seeded, incurredOn: { gt: new Date('2026-10-09T00:00:00Z') } } }),
    ).toBe(0);
    expect(await t.prisma.expense.count({ where: seeded })).toBeGreaterThan(0);
  });

  it('attaches receipts and releases last month’s statement for both properties, once', async () => {
    const services: SeedServices = { storage: t.app.get(FILE_STORAGE), statements: t.app.get(StatementsService) };
    const { log } = await seedTestAccounts(t.prisma, identity, ACCOUNTS, now, services);
    expect(log.filter((l) => l.startsWith('released the 2026-09 statement'))).toHaveLength(2);

    const seeded = { propertyId: { in: SEED_PROPERTIES.map((p) => p.id) } };
    expect(await t.prisma.expense.count({ where: { ...seeded, receipts: { none: {} } } })).toBe(0);
    const statements = await t.prisma.ownerStatement.findMany({ where: seeded, include: { pdfFile: true } });
    expect(statements.map((s) => [s.status, s.periodMonth.toISOString().slice(0, 10)])).toEqual([
      ['RELEASED', '2026-09-01'],
      ['RELEASED', '2026-09-01'],
    ]);
    expect(statements.every((s) => s.pdfFile?.purpose === 'STATEMENT_PDF' && s.netCents! > 0)).toBe(true);
    // Cedar had an owner stay: its standard cleaning fee is on the statement.
    const cedar = statements.find((s) => s.propertyId === SEED_PROPERTIES[1].id)!;
    expect(cedar.ownerStayCleaningCents).toBe(15_000);
    expect(await t.prisma.auditLog.count({ where: { action: 'statement.release' } })).toBe(2);

    // The owner's figures for September match what was released.
    const summary = await t
      .as('seed-owner')
      .get(`/v1/properties/${cedar.propertyId}/summary?month=2026-09`)
      .expect(200);
    expect(summary.body.netCents).toBe(cedar.netCents);

    const again = await seedTestAccounts(t.prisma, identity, ACCOUNTS, now, services);
    expect(again.log.filter((l) => l.includes('already released'))).toHaveLength(2);
    expect(await t.prisma.storedFile.count({ where: { ...seeded, purpose: 'STATEMENT_PDF' } })).toBe(2);
  });

  it('swaps its own sample receipts for new ones on request, leaving real uploads alone', async () => {
    const services: SeedServices = { storage: t.app.get(FILE_STORAGE), statements: t.app.get(StatementsService) };
    await seedTestAccounts(t.prisma, identity, ACCOUNTS, now, services);
    const seeded = { propertyId: { in: SEED_PROPERTIES.map((p) => p.id) } };
    const before = await t.prisma.receipt.findMany({ where: { ...seeded, voidedAt: null } });
    expect(before.length).toBeGreaterThan(0);
    // A real upload on a seeded expense keeps its place.
    const real = before[0]!;
    const realFile = await t.prisma.storedFile.findUniqueOrThrow({ where: { id: real.fileId } });
    await t.prisma
      .$executeRaw`UPDATE "StoredFile" SET "originalFilename" = 'Costco till slip.pdf' WHERE id = ${realFile.id}::uuid`;

    const { log } = await seedTestAccounts(t.prisma, identity, ACCOUNTS, now, { ...services, refreshReceipts: true });
    expect(log).toContain(`voided ${before.length - 1} old sample receipts`);
    const after = await t.prisma.receipt.findMany({ where: { ...seeded, voidedAt: null } });
    expect(after).toHaveLength(before.length);
    expect(after.find((r) => r.id === real.id)).toBeDefined();
    expect(after.filter((r) => before.some((b) => b.id === r.id))).toHaveLength(1);
    const voided = await t.prisma.receipt.findMany({ where: { ...seeded, voidedAt: { not: null } } });
    expect(voided).toHaveLength(before.length - 1);
    expect(voided.every((r) => r.voidReason === 'Replaced by the dev seed’s new sample receipt')).toBe(true);
  });

  it('redraws just the sample receipts with seed:receipts, no accounts needed', async () => {
    const storage = t.app.get<FileStorage>(FILE_STORAGE);
    await seedTestAccounts(t.prisma, identity, ACCOUNTS, now, { storage, statements: t.app.get(StatementsService) });
    const seeded = { propertyId: { in: SEED_PROPERTIES.map((p) => p.id) } };
    const before = await t.prisma.receipt.count({ where: { ...seeded, voidedAt: null } });
    const bookings = await t.prisma.booking.count();

    expect(await refreshSampleReceipts(t.prisma, storage)).toEqual({ voided: before, attached: before });
    expect(await t.prisma.receipt.count({ where: { ...seeded, voidedAt: null } })).toBe(before);
    expect(await t.prisma.receipt.count({ where: { ...seeded, voidedAt: { not: null } } })).toBe(before);
    expect(await t.prisma.booking.count()).toBe(bookings);
  });

  it('needs an admin to record who entered the data', async () => {
    await resetDb(t.prisma);
    await expect(seedTestAccounts(t.prisma, identity, ACCOUNTS, now)).rejects.toThrow(/bootstrap/);
  });
});
