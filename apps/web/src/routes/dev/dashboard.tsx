import { useState } from 'react';
import { createFileRoute, notFound } from '@tanstack/react-router';
import type { RestockItem } from '@truhost/shared';
import { AppShell } from '../../components/shell/app-shell';
import { DashboardView, type KpiView } from '../../components/dashboard/dashboard-view';
import type { Dashboard, DashboardYear } from '../../lib/api-types';
import type { CalendarStay } from '../../lib/calendar';
import { DEV_DAMAGE } from '../../lib/dev-damage-fixtures';
import { navItems } from '../../lib/nav';
import { queries } from '../../lib/queries';

/**
 * Dev-only preview of the dashboard layout with FIXTURE data (not served in production builds). The real
 * dashboard at /admin only ever shows figures from the API. `?state=empty` previews the no-properties state;
 * `?state=new` a single property with nothing entered yet; `?state=pending` a month whose stays are all still waiting
 * on their payout (no gross yet, only expenses); `?state=single` one property chosen in the switcher, with its details.
 * `?damage=many` adds more open damage reports (the card's list scrolls); `?damage=none` shows none open.
 */
export const Route = createFileRoute('/dev/dashboard')({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  validateSearch: (s: Record<string, unknown>) => ({
    state: (['empty', 'new', 'error', 'pending', 'single'] as const).find((v) => v === s.state) ?? 'data',
    damage: s.damage === 'many' || s.damage === 'none' ? s.damage : undefined,
  }),
  component: Preview,
});

/** Dev-only stand-in for an uploaded cover photo (an illustration, not a real property). */
const SAMPLE_PHOTO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9cc3e4"/><stop offset="1" stop-color="#e8f1f6"/></linearGradient></defs>
<rect width="640" height="360" fill="url(#s)"/>
<path d="M0 230 L120 120 L210 200 L320 90 L450 210 L540 140 L640 220 V360 H0Z" fill="#6f8f88"/>
<path d="M0 270 L140 200 L260 260 L380 190 L520 260 L640 230 V360 H0Z" fill="#3f6b5a"/>
<rect x="250" y="235" width="140" height="80" fill="#8a5a3c"/><path d="M235 240 L320 185 L405 240Z" fill="#5a3a28"/>
<rect x="305" y="270" width="30" height="45" fill="#f3e7c4"/><rect x="0" y="310" width="640" height="50" fill="#2f5548"/>
</svg>`;
const SAMPLE_PHOTO = `data:image/svg+xml,${encodeURIComponent(SAMPLE_PHOTO_SVG)}`;
const samplePhoto = { id: 'photo-1', url: SAMPLE_PHOTO, thumbUrl: SAMPLE_PHOTO, expiresAt: '2026-11-20T20:05:00Z' };

const FIXTURE_PROPERTIES = [
  // The first has a cover photo; the others show their stand-in scenes.
  { id: 'p1', name: 'Fixture Suite', city: 'Chilliwack', province: 'BC', coverPhoto: samplePhoto },
  { id: 'p2', name: 'Fixture Cabin', city: 'Cultus Lake', province: 'BC', coverPhoto: null },
  { id: 'p3', name: 'Fixture Retreat', city: 'Harrison Hot Springs', province: 'BC', coverPhoto: null },
];

const stay = (
  id: string,
  propertyId: string,
  checkInDate: string,
  checkOutDate: string,
  nights: number,
  kind: CalendarStay['kind'] = 'GUEST',
  channel: CalendarStay['channel'] = 'AIRBNB',
): CalendarStay => ({
  id,
  propertyId,
  kind,
  channel,
  checkInDate,
  checkOutDate,
  nights,
});

const FIXTURE_STAYS: CalendarStay[] = [
  stay('s1', 'p1', '2026-10-01', '2026-10-04', 3),
  stay('s2', 'p1', '2026-10-08', '2026-10-12', 4, 'GUEST', 'VRBO'),
  stay('s3', 'p2', '2026-10-09', '2026-10-11', 2, 'GUEST', 'BOOKING_COM'),
  stay('s4', 'p1', '2026-10-15', '2026-10-18', 3),
  stay('s5', 'p2', '2026-10-17', '2026-10-24', 7, 'OWNER_STAY'),
  stay('s6', 'p1', '2026-10-22', '2026-10-27', 5, 'GUEST', 'DIRECT'),
  stay('s7', 'p1', '2026-10-30', '2026-11-01', 2),
  // The owner-managed property: the owner stays a few nights in the first week (striped on the timeline).
  stay('s8', 'p3', '2026-10-05', '2026-10-09', 4, 'OWNER_STAY'),
];

/** Per-day strip derived from the fixture stays (two properties, October). */
const FIXTURE_NIGHTS = Array.from({ length: 31 }, (_, i) => {
  const day = `2026-10-${String(i + 1).padStart(2, '0')}`;
  const covering = FIXTURE_STAYS.filter((s) => s.checkInDate <= day && day < s.checkOutDate);
  const unavailable = covering.filter((s) => s.kind !== 'GUEST').length;
  return { booked: covering.filter((s) => s.kind === 'GUEST').length, available: 2 - unavailable };
});

const FIXTURE: Dashboard = {
  month: '2026-10',
  today: '2026-10-06',
  period: 'MONTH_TO_DATE',
  scope: { propertyId: null, propertyCount: 2 },
  kpis: {
    grossCents: 412_340,
    stays: 6,
    incompleteBookings: 1,
    managementFeeCents: 90_715,
    feeRatesBps: [2200],
    nightsBooked: 19,
    availableNights: 55,
    occupancyBps: 3455,
    avgNightlyEarningsCents: 24_255,
    completeNights: 17,
    // Five paid stays (the sixth is waiting on its payout); they sum to grossCents.
    grossByStay: [
      { propertyId: 'p1', checkInDate: '2026-10-02', checkOutDate: '2026-10-05', grossCents: 51_000 },
      { propertyId: 'p2', checkInDate: '2026-10-06', checkOutDate: '2026-10-10', grossCents: 88_340 },
      { propertyId: 'p1', checkInDate: '2026-10-12', checkOutDate: '2026-10-15', grossCents: 64_000 },
      { propertyId: 'p3', checkInDate: '2026-10-16', checkOutDate: '2026-10-22', grossCents: 132_000 },
      { propertyId: 'p2', checkInDate: '2026-10-24', checkOutDate: '2026-10-28', grossCents: 77_000 },
    ],
    feeShareBps: 2200,
    nightsByDay: FIXTURE_NIGHTS,
    nightlyLowCents: 17_000,
    nightlyHighCents: 26_400,
  },
  comparison: null,
  noComparisonReason: 'MONTH_NOT_ENDED',
  breakdown: {
    grossCents: 412_340,
    managementFeeCents: 90_715,
    ownerExpensesCents: 6_418,
    netToOwnersCents: 315_207,
    cleaningFeesCents: 51_000,
  },
  properties: [
    {
      ...FIXTURE_PROPERTIES[0]!,
      archived: false,
      hasPlan: true,
      feeRateBps: 2200,
      coverPhoto: samplePhoto,
      occupancyBps: 5484,
      nightsBooked: 17,
      grossCents: 412_340,
    },
    {
      ...FIXTURE_PROPERTIES[1]!,
      archived: false,
      hasPlan: false,
      feeRateBps: null,
      coverPhoto: null,
      occupancyBps: 833,
      nightsBooked: 2,
      grossCents: 0,
    },
    {
      // An admin's own property: on the 0% plan.
      ...FIXTURE_PROPERTIES[2]!,
      archived: false,
      hasPlan: true,
      feeRateBps: 0,
      coverPhoto: null,
      occupancyBps: 0,
      nightsBooked: 0,
      grossCents: 0,
    },
  ],
  attention: {
    total: 5,
    counts: { PAYOUT_MISSING: 3, RECEIPT_MISSING: 1, NO_PLAN: 1, INVITE_PENDING: 0 },
    items: [
      {
        kind: 'PAYOUT_MISSING',
        id: 'b1',
        propertyId: 'p2',
        propertyName: 'Fixture Cabin',
        title: 'Payout not entered',
        detail: 'Stay from Oct 2 (2 nights) isn’t counted until its payout and cleaning fee are entered.',
        date: '2026-10-02',
      },
      {
        kind: 'PAYOUT_MISSING',
        id: 'b2',
        propertyId: 'p1',
        propertyName: 'Fixture Suite',
        title: 'Payout not entered',
        detail: 'Stay from Oct 4 (3 nights) isn’t counted until its payout and cleaning fee are entered.',
        date: '2026-10-04',
      },
      {
        kind: 'PAYOUT_MISSING',
        id: 'b3',
        propertyId: 'p2',
        propertyName: 'Fixture Cabin',
        title: 'Payout not entered',
        detail: 'Stay from Oct 9 (2 nights) isn’t counted until its payout and cleaning fee are entered.',
        date: '2026-10-09',
      },
      {
        kind: 'RECEIPT_MISSING',
        id: 'e1',
        propertyId: 'p1',
        propertyName: 'Fixture Suite',
        title: 'Receipt missing',
        detail: 'Coffee pods, $24.99. Owner-borne expenses need a receipt.',
        date: '2026-10-03',
      },
      {
        kind: 'NO_PLAN',
        id: 'p2',
        propertyId: 'p2',
        propertyName: 'Fixture Cabin',
        title: 'No plan in force',
        detail: 'Fixture Cabin has no management plan for October 2026, so no TruPlan fee is charged.',
        date: null,
      },
    ],
  },
  upcoming: {
    total: 9,
    items: [
      {
        type: 'CHECK_IN',
        date: '2026-10-08',
        bookingId: 's2',
        propertyId: 'p1',
        propertyName: 'Fixture Suite',
        kind: 'GUEST',
        nights: 4,
        guestName: 'Fixture Guest',
      },
      {
        type: 'CHECK_IN',
        date: '2026-10-09',
        bookingId: 's3',
        propertyId: 'p2',
        propertyName: 'Fixture Cabin',
        kind: 'GUEST',
        nights: 2,
        guestName: null,
      },
      {
        type: 'CHECK_OUT',
        date: '2026-10-11',
        bookingId: 's3',
        propertyId: 'p2',
        propertyName: 'Fixture Cabin',
        kind: 'GUEST',
        nights: 2,
        guestName: null,
      },
      {
        type: 'CHECK_OUT',
        date: '2026-10-12',
        bookingId: 's2',
        propertyId: 'p1',
        propertyName: 'Fixture Suite',
        kind: 'GUEST',
        nights: 4,
        guestName: 'Fixture Guest',
      },
      {
        type: 'CHECK_IN',
        date: '2026-10-15',
        bookingId: 's4',
        propertyId: 'p1',
        propertyName: 'Fixture Suite',
        kind: 'GUEST',
        nights: 3,
        guestName: null,
      },
      {
        type: 'CHECK_IN',
        date: '2026-10-17',
        bookingId: 's5',
        propertyId: 'p2',
        propertyName: 'Fixture Cabin',
        kind: 'OWNER_STAY',
        nights: 7,
        guestName: null,
      },
      {
        type: 'CHECK_OUT',
        date: '2026-10-18',
        bookingId: 's4',
        propertyId: 'p1',
        propertyName: 'Fixture Suite',
        kind: 'GUEST',
        nights: 3,
        guestName: null,
      },
      {
        type: 'CHECK_IN',
        date: '2026-10-19',
        bookingId: 's9',
        propertyId: 'p1',
        propertyName: 'Fixture Suite',
        kind: 'GUEST',
        nights: 2,
        guestName: null,
      },
    ],
  },
};

const EMPTY_SINGLE: Dashboard = {
  ...FIXTURE,
  scope: { propertyId: null, propertyCount: 1 },
  kpis: {
    grossCents: 0,
    stays: 0,
    incompleteBookings: 0,
    managementFeeCents: 0,
    feeRatesBps: [2200],
    nightsBooked: 0,
    availableNights: 31,
    occupancyBps: 0,
    avgNightlyEarningsCents: null,
    completeNights: 0,
    grossByStay: [],
    feeShareBps: null,
    nightsByDay: Array.from({ length: 31 }, () => ({ booked: 0, available: 1 })),
    nightlyLowCents: null,
    nightlyHighCents: null,
  },
  breakdown: { grossCents: 0, managementFeeCents: 0, ownerExpensesCents: 0, netToOwnersCents: 0, cleaningFeesCents: 0 },
  properties: [
    {
      ...FIXTURE_PROPERTIES[0]!,
      archived: false,
      hasPlan: true,
      feeRateBps: 2200,
      coverPhoto: null,
      occupancyBps: 0,
      nightsBooked: 0,
      grossCents: 0,
    },
  ],
  attention: { total: 0, counts: { PAYOUT_MISSING: 0, RECEIPT_MISSING: 0, NO_PLAN: 0, INVITE_PENDING: 0 }, items: [] },
  upcoming: { total: 0, items: [] },
};

/** Fixture Suite's full record, as the properties list returns it (made-up details, for the single-property card). */
const SUITE_RECORD = {
  ...FIXTURE_PROPERTIES[0]!,
  description: 'A bright two-bedroom suite near the river trails, with a full kitchen and a fenced yard.',
  bedrooms: 2,
  bathrooms: 1,
  halfBathrooms: 1,
  maxGuests: 5,
  airbnbUrl: 'https://www.airbnb.ca/rooms/1',
  vrboUrl: 'https://www.vrbo.com/1',
  bookingComUrl: null,
  addressLine1: '100 Example Road',
  addressLine2: null,
  postalCode: 'V2P 0A1',
  country: 'CA',
  timeZone: 'America/Vancouver',
  checkInTime: '16:00',
  checkOutTime: '11:00',
  provincialRegistrationNumber: 'H000000000',
  businessLicenceNumber: null,
  archivedAt: null,
  coverPhoto: samplePhoto,
};

/** Fixture Suite on its own (chosen in the switcher). */
const SINGLE: Dashboard = {
  ...FIXTURE,
  scope: { propertyId: 'p1', propertyCount: 1 },
  properties: [FIXTURE.properties[0]!],
};

/** Early in a month: three stays in, none with its payout yet, and an owner-borne expense. Net isn't final. */
const PENDING: Dashboard = {
  ...FIXTURE,
  kpis: {
    ...FIXTURE.kpis,
    grossCents: 0,
    stays: 3,
    incompleteBookings: 3,
    managementFeeCents: 0,
    grossByStay: [],
    feeShareBps: null,
    avgNightlyEarningsCents: null,
    completeNights: 0,
    nightlyLowCents: null,
    nightlyHighCents: null,
  },
  breakdown: {
    grossCents: 0,
    managementFeeCents: 0,
    ownerExpensesCents: 4_200,
    netToOwnersCents: -4_200,
    cleaningFeesCents: 0,
  },
  properties: FIXTURE.properties.map((p) => ({ ...p, grossCents: 0 })),
};

const supply = (
  id: string,
  property: (typeof FIXTURE_PROPERTIES)[number],
  name: string,
  levelPct: number,
  urgency: RestockItem['urgency'],
  category: RestockItem['category'],
): RestockItem => ({
  id,
  propertyId: property.id,
  property: { id: property.id, name: property.name },
  name,
  category,
  thresholdPct: 25,
  position: 0,
  levelPct,
  state: levelPct === 0 ? 'OUT' : levelPct <= 25 ? 'LOW' : 'OK',
  lastCheckedAt: '2026-10-05T18:00:00.000Z',
  archivedAt: null,
  urgency,
});

const FIXTURE_SUPPLIES: RestockItem[] = [
  supply('s1', FIXTURE_PROPERTIES[1]!, 'Coffee pods', 0, 'OUT', 'KITCHEN'),
  supply('s2', FIXTURE_PROPERTIES[0]!, 'Conditioner', 0, 'OUT', 'BATHROOM'),
  supply('s3', FIXTURE_PROPERTIES[0]!, 'Toilet paper', 25, 'LOW', 'BATHROOM'),
  supply('s4', FIXTURE_PROPERTIES[1]!, 'Dryer sheets', 25, 'LOW', 'LAUNDRY'),
  supply('s5', FIXTURE_PROPERTIES[0]!, 'Dish soap', 25, 'LOW', 'KITCHEN'),
  supply('s6', FIXTURE_PROPERTIES[1]!, 'Hand soap', 25, 'LOW', 'BATHROOM'),
  supply('s7', FIXTURE_PROPERTIES[0]!, 'Laundry detergent', 25, 'LOW', 'LAUNDRY'),
  supply('s8', FIXTURE_PROPERTIES[0]!, 'Shampoo', 50, 'SOON', 'BATHROOM'),
  supply('s9', FIXTURE_PROPERTIES[1]!, 'Paper towels', 50, 'SOON', 'KITCHEN'),
  supply('s10', FIXTURE_PROPERTIES[0]!, 'Cleaning spray', 50, 'SOON', 'CLEANING'),
];

/**
 * Made-up months for the year-to-date views (January through October 2026, October still under way), and for
 * stepping back through the trend: 2025 in full, and 2024 from its first stays in June. The totals are the months
 * added up as the API does: sums, with occupancy, avg. nightly and fee share from their parts.
 */
// [gross, fee, owner expenses, nights booked, available, complete nights, stays, waiting on payout]
type RawMonth = [number, number, number, number, number, number, number, number];
const RAW_2026: RawMonth[] = [
  [298_000, 65_560, 8_200, 34, 93, 34, 7, 0],
  [356_500, 78_430, 4_100, 41, 84, 41, 8, 0],
  [402_000, 88_440, 12_350, 46, 93, 46, 9, 0],
  [318_000, 69_960, 6_000, 37, 90, 37, 7, 0],
  [455_000, 100_100, 9_900, 52, 93, 52, 10, 0],
  [548_000, 120_560, 15_200, 61, 90, 61, 12, 0],
  [612_500, 134_750, 7_400, 66, 93, 66, 13, 0],
  [588_000, 129_360, 11_050, 63, 93, 63, 12, 0],
  [431_000, 94_820, 5_600, 48, 90, 48, 10, 0],
  [412_340, 90_715, 6_418, 19, 55, 17, 6, 1],
];

/** 2026 runs on past October with what's booked so far (nothing complete yet in those months). */
const FULL_2026: RawMonth[] = [
  ...RAW_2026,
  [365_000, 80_300, 0, 40, 90, 0, 8, 0],
  [520_000, 114_400, 0, 55, 93, 0, 10, 0],
];
const EMPTY_MONTH: RawMonth = [0, 0, 0, 0, 0, 0, 0, 0];

/** An earlier year at a fraction of 2026's finished months, keeping nights within what was available. */
const scaled = (by: number): RawMonth[] =>
  [...RAW_2026.slice(0, 9), RAW_2026[8]!, RAW_2026[3]!, RAW_2026[6]!].map(([g, f, e, n, a, , st]) => {
    const nights = Math.min(a, Math.round(n * by));
    return [Math.round(g * by), Math.round(f * by), e, nights, a, nights, Math.max(1, Math.round(st * by)), 0];
  });

const RAW_BY_YEAR: Record<number, RawMonth[]> = {
  2026: FULL_2026,
  2025: scaled(0.82),
  2024: scaled(0.6).map((r, i) => (i < 5 ? EMPTY_MONTH : r)),
};

const half = (n: number, d: number) => Math.floor((2 * n + d) / (2 * d));
const span = (rows: RawMonth[]) => {
  const sum = (i: number) => rows.reduce((a, r) => a + r[i]!, 0);
  const gross = sum(0);
  return {
    grossCents: gross,
    managementFeeCents: sum(1),
    ownerExpensesCents: sum(2),
    netToOwnersCents: gross - sum(1) - sum(2),
    cleaningFeesCents: sum(6) * 8_500,
    stays: sum(6),
    incompleteBookings: sum(7),
    nightsBooked: sum(3),
    availableNights: sum(4),
    occupancyBps: sum(4) > 0 ? half(sum(3) * 10_000, sum(4)) : null,
    avgNightlyEarningsCents: sum(5) > 0 ? half(gross, sum(5)) : null,
    completeNights: sum(5),
    feeShareBps: gross > 0 ? half(sum(1) * 10_000, gross) : null,
  };
};

/** When the preview's properties' figures start (the API's `since`): June 2024, so 2024 charts from June. */
const PREVIEW_SINCE = '2024-06-03';

/**
 * January (or June, in 2024) through `through` of a fixture year, judged against the preview's today (6 October
 * 2026), as the API leaves out the months before the properties' start.
 */
function fixtureYear(year: number, through: string): DashboardYear {
  const today = '2026-10-06';
  const raw = (RAW_BY_YEAR[year] ?? Array.from({ length: 12 }, () => EMPTY_MONTH))
    .slice(0, Number(through.slice(5, 7)))
    .map((r, i) => ({ r, month: `${year}-${String(i + 1).padStart(2, '0')}` }))
    .filter(({ month }) => month >= PREVIEW_SINCE.slice(0, 7));
  return {
    year,
    through,
    today,
    since: PREVIEW_SINCE,
    months: raw.map(({ r, month }) => {
      const now = today.slice(0, 7);
      const period: DashboardYear['months'][number]['period'] =
        month < now ? 'COMPLETE' : month === now ? 'MONTH_TO_DATE' : 'UPCOMING';
      return { month, period, ...span([r]) };
    }),
    totals: span(raw.map(({ r }) => r)),
  };
}

/** The year query, answered from the fixtures by a stand-in client. */
const previewYearQuery = (through: string) =>
  queries.dashboardYear(
    {
      GET: async () => {
        await new Promise((r) => setTimeout(r, 250));
        return { data: fixtureYear(Number(through.slice(0, 4)), through), response: new Response() };
      },
    } as never,
    through,
    null,
  );

/** `?damage=many`: more open reports, with a spread of severities, deadlines and properties to sort. */
const MORE_DAMAGE = (
  [
    ['Scuffed hallway wall', 'MINOR', 'Fixture Cabin', '2026-10-02', '2026-10-16'],
    ['Broken lamp shade', 'MINOR', 'Fixture Retreat', '2026-10-05', '2026-10-08'],
    ['Water ring on the table', 'MODERATE', 'Fixture Retreat', '2026-10-01', '2026-10-15'],
    ['Torn bedroom curtain', 'MODERATE', 'Fixture Suite', '2026-09-28', '2026-10-03'],
    ['Chipped bathtub enamel', 'SEVERE', 'Fixture Retreat', '2026-10-03', '2026-10-17'],
  ] as const
).map(([title, severity, name, discoveredOn, claimDeadline], i) => {
  const r = DEV_DAMAGE[0]!;
  return {
    ...r,
    id: `dm-${i}`,
    title,
    severity,
    discoveredOn,
    claimDeadline,
    property: { ...r.property, id: `pm-${i}`, name },
  };
});

function Preview() {
  const [kpiView, setKpiView] = useState<KpiView>('month');
  const { state, damage: damageCount } = Route.useSearch();
  const [month, setMonth] = useState('2026-10');
  const props =
    state === 'empty'
      ? []
      : state === 'new'
        ? [FIXTURE_PROPERTIES[0]!]
        : state === 'single'
          ? [SUITE_RECORD]
          : FIXTURE_PROPERTIES;
  return (
    <AppShell
      nav={navItems({ staffRole: 'ADMIN', memberships: [] })}
      user={{ name: 'Preview Admin', initials: 'PA', role: 'Admin', email: 'admin@example.test' }}
      properties={props}
      selectedPropertyId={null}
      onSelectProperty={() => undefined}
      allowAllProperties
      onSignOut={() => undefined}
    >
      <p className="mb-4 rounded-control bg-lavender-tint px-3 py-2 text-sm text-lavender-deep">
        Dev preview with fixture data. The real dashboard is at /admin.
      </p>
      <DashboardView
        firstName="Preview"
        now={new Date('2026-10-06T09:30:00')}
        month={month}
        onMonthChange={setMonth}
        scope={{ propertyId: null, name: null }}
        properties={props}
        dashboard={
          state === 'empty' || state === 'error'
            ? undefined
            : state === 'new'
              ? EMPTY_SINGLE
              : state === 'pending'
                ? PENDING
                : state === 'single'
                  ? SINGLE
                  : FIXTURE
        }
        dashboardError={state === 'error' ? new Error('preview') : null}
        onRetryDashboard={() => undefined}
        retryingDashboard={false}
        weekStart="2026-10-06"
        stays={
          state === 'data' || state === 'pending' || state === 'single'
            ? FIXTURE_STAYS
            : state === 'error'
              ? undefined
              : []
        }
        staysError={state === 'error' ? new Error('preview') : null}
        onRetryStays={() => undefined}
        retryingStays={false}
        supplies={
          state === 'data' || state === 'pending' || state === 'single'
            ? FIXTURE_SUPPLIES
            : state === 'error'
              ? undefined
              : []
        }
        suppliesError={state === 'error' ? new Error('preview') : null}
        onAction={() => undefined}
        damage={
          state === 'data' || state === 'pending' || state === 'single'
            ? damageCount === 'none'
              ? []
              : damageCount === 'many'
                ? [...DEV_DAMAGE.filter((r) => r.status !== 'RESOLVED'), ...MORE_DAMAGE]
                : DEV_DAMAGE.filter((r) => r.status !== 'RESOLVED')
            : []
        }
        onReportDamage={() => undefined}
        onOpenDamage={() => undefined}
        onAddProperty={() => undefined}
        kpiView={kpiView}
        onKpiViewChange={setKpiView}
        year={state === 'error' || state === 'empty' ? undefined : fixtureYear(Number(month.slice(0, 4)), month)}
        yearQuery={previewYearQuery}
      />
    </AppShell>
  );
}
