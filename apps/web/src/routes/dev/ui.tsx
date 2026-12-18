import { useState } from 'react';
import { createFileRoute, notFound } from '@tanstack/react-router';
import { Plus, Sparkles } from 'lucide-react';
import { ApiError } from '@truhost/api-client';
import { CoverPhotoCard } from '../../components/cover-photo-card';
import { DeletePropertyDialog } from '../../components/delete-property-dialog';
import { ExpenseDialog } from '../../components/expense-dialog';
import { PropertyDetailsCard } from '../../components/property-details-card';
import { PropertyDialog } from '../../components/property-dialog';
import { KpiCard, KpiMoney, KpiOf } from '../../components/dashboard/kpi-card';
import { NightlyRange, NightsStrip, ShareBar, StaysBar } from '../../components/dashboard/kpi-charts';
import { AllClearIllustration } from '../../components/illustrations/all-clear';
import { BookingsIllustration } from '../../components/illustrations/bookings';
import { ComingUpIllustration } from '../../components/illustrations/coming-up';
import { ExpensesIllustration } from '../../components/illustrations/expenses';
import { ReceiptsIllustration } from '../../components/illustrations/receipts';
import { RevenueIllustration } from '../../components/illustrations/revenue';
import { Guide } from '../../components/guide/guide';
import { GuidePicker } from '../../components/guide/guide-picker';
import { PropertyCard } from '../../components/property-card';
import { AppShell } from '../../components/shell/app-shell';
import { NotificationsBell } from '../../components/shell/notifications-bell';
import { ErrorAlert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import { ConfirmDialog, Dialog } from '../../components/ui/dialog';
import { EmptyState } from '../../components/ui/empty-state';
import { DatePicker } from '../../components/ui/date-picker';
import { Field } from '../../components/ui/field';
import { MonthPicker } from '../../components/ui/month-picker';
import { MonthStepper } from '../../components/ui/month-stepper';
import { addDays } from '../../lib/dates';
import { Input, Textarea } from '../../components/ui/input';
import { Select } from '../../components/ui/select';
import { PageHeader } from '../../components/ui/page-header';
import { Confirmation } from '../../components/ui/confirmation';
import { Pill } from '../../components/ui/pill';
import { CleanStatusPill } from '../../components/cleaner/clean-status-pill';
import { SuccessNotice } from '../../components/ui/success-notice';
import { Table, TableState, TBody, Td, Th, THead, Tr } from '../../components/ui/table';
import { GuideContext } from '../../lib/guide-context';
import { GUIDE_CHARACTERS, GUIDES, guideLabel, type GuideCharacter } from '../../lib/guides';
import { navItems } from '../../lib/nav';

/**
 * Dev-only style guide: the shell with sample data and every component in every state. Not served in production
 * builds. Sample names here are placeholders, not real data.
 */
export const Route = createFileRoute('/dev/ui')({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  component: StyleGuide,
});

/** Dev-only stand-in for an uploaded cover photo (an illustration, not a real property). */
const SAMPLE_PHOTO = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9cc3e4"/><stop offset="1" stop-color="#e8f1f6"/></linearGradient></defs>
<rect width="640" height="360" fill="url(#s)"/>
<path d="M0 230 L120 120 L210 200 L320 90 L450 210 L540 140 L640 220 V360 H0Z" fill="#6f8f88"/>
<path d="M0 270 L140 200 L260 260 L380 190 L520 260 L640 230 V360 H0Z" fill="#3f6b5a"/>
<rect x="250" y="235" width="140" height="80" fill="#8a5a3c"/><path d="M235 240 L320 185 L405 240Z" fill="#5a3a28"/>
<rect x="305" y="270" width="30" height="45" fill="#f3e7c4"/><rect x="0" y="310" width="640" height="50" fill="#2f5548"/>
</svg>`)}`;

/** A second dev-only illustration: a lake cabin at sunset. */
const SAMPLE_PHOTO_2 = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
<defs><linearGradient id="d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3b27a"/><stop offset="1" stop-color="#f7e2c4"/></linearGradient></defs>
<rect width="640" height="360" fill="url(#d)"/><circle cx="470" cy="150" r="46" fill="#fbe3a6"/>
<path d="M0 210 L150 130 L260 190 L380 120 L520 200 L640 160 V360 H0Z" fill="#8a6f86"/>
<rect x="0" y="235" width="640" height="125" fill="#5d8aa8"/><path d="M0 250 H640" stroke="#f7e2c4" stroke-opacity=".5" stroke-width="3"/>
<rect x="90" y="190" width="120" height="60" fill="#e8dcc8"/><path d="M78 195 L150 150 L222 195Z" fill="#5a3a28"/>
<rect x="138" y="215" width="24" height="35" fill="#5a3a28"/><rect x="0" y="300" width="640" height="60" fill="#3f6b5a"/>
</svg>`)}`;

const sampleProperties = [
  { id: 'a', name: 'Cedar Suite', city: 'Chilliwack', province: 'BC', photoUrl: SAMPLE_PHOTO },
  { id: 'b', name: 'Lakeview Cabin', city: 'Cultus Lake', province: 'BC', photoUrl: null },
  { id: 'c', name: 'Garden Loft', city: 'Chilliwack', province: 'BC', photoUrl: SAMPLE_PHOTO_2 },
  { id: 'd', name: 'Harbour View', city: 'Harrison Hot Springs', province: 'BC', photoUrl: null },
];

const sampleProperty = {
  id: '00000000-0000-7000-8000-000000000001',
  name: 'Cedar Suite',
  addressLine1: '1 Sample St',
  addressLine2: null,
  city: 'Chilliwack',
  province: 'BC',
  postalCode: 'V2P 1A1',
  country: 'CA',
  timeZone: 'America/Vancouver',
  checkInTime: '16:00',
  checkOutTime: '11:00',
  businessLicenceNumber: null,
  archivedAt: null,
  coverPhoto: { id: 'photo', url: SAMPLE_PHOTO, thumbUrl: SAMPLE_PHOTO, expiresAt: '2026-11-20T20:05:00Z' },
  description: 'Ground-floor suite with a private patio, ten minutes from the river trails.',
  bedrooms: 2,
  bathrooms: 1,
  halfBathrooms: 1,
  maxGuests: 4,
  airbnbUrl: 'https://www.airbnb.ca/rooms/0000000',
  vrboUrl: null,
  bookingComUrl: 'https://www.booking.com/hotel/ca/sample.html',
  provincialRegistrationNumber: 'H123456789',
  standardCleaningFeeCents: 9_500,
  defaultCleanerPayCents: 7_000,
};

/** The board's sample month: 17 of 31 nights booked. */
const SAMPLE_BOOKED = new Set([1, 2, 3, 8, 9, 10, 11, 15, 16, 17, 22, 23, 24, 25, 26, 30, 31]);
/** Five paid stays in October, for the gross revenue chart. */
const SAMPLE_STAYS = [50_400, 67_200, 50_400, 84_000, 33_600].map((grossCents, i) => ({
  propertyId: 'p1',
  checkInDate: `2026-10-${String(2 + i * 6).padStart(2, '0')}`,
  checkOutDate: `2026-10-${String(5 + i * 6).padStart(2, '0')}`,
  grossCents,
}));

const SAMPLE_NIGHTS = Array.from({ length: 31 }, (_, i) => ({
  booked: SAMPLE_BOOKED.has(i + 1) ? 1 : 0,
  available: 1,
}));

const sampleError = new ApiError(409, {
  type: 'about:blank',
  title: 'Conflict',
  status: 409,
  code: 'PLAN_RATE_LOCKED',
  detail: 'This plan is in use; create a new plan to change the rate',
});

function StyleGuide() {
  const [selected, setSelected] = useState<string | null>('a');
  const [dialog, setDialog] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [role, setRole] = useState('CLEANER');
  const [guide, setGuide] = useState<GuideCharacter>('sage');
  const [propertyDialog, setPropertyDialog] = useState<'new' | 'edit' | null>(null);
  const [deleteDialog, setDeleteDialog] = useState<'allowed' | 'blocked' | null>(null);
  const [expenseDialog, setExpenseDialog] = useState(false);
  const [stay, setStay] = useState({ checkIn: '2026-10-14', checkOut: '2026-10-18' });
  const [purchased, setPurchased] = useState('');
  const [startMonth, setStartMonth] = useState('2026-11');
  const nav = navItems({ staffRole: 'ADMIN', memberships: [{ role: 'OWNER' }] }).map((item, i) =>
    i === 3 ? { ...item, badge: 2 } : item,
  );

  return (
    <AppShell
      nav={nav}
      portal="Admin Portal"
      user={{ name: 'Sample Admin', initials: 'SA', role: 'Admin', email: 'admin@example.test' }}
      properties={sampleProperties}
      selectedPropertyId={selected}
      onSelectProperty={setSelected}
      notifications={
        <NotificationsBell
          unread={2}
          items={[
            {
              id: 'n1',
              kind: 'SUPPLY_OUT',
              title: 'Coffee pods has run out',
              body: 'Sample Property · Marked Empty',
              property: { id: 'p1', name: 'Sample Property' },
              entityType: 'SupplyItem',
              entityId: 's1',
              readAt: null,
              createdAt: '2026-10-13T09:00:00.000Z',
            },
            {
              id: 'n2',
              kind: 'SUPPLY_LOW',
              title: 'Toilet paper is running low',
              body: 'Sample Property · 25% Left (Restocked at 25%)',
              property: { id: 'p1', name: 'Sample Property' },
              entityType: 'SupplyItem',
              entityId: 's2',
              readAt: '2026-10-12T10:00:00.000Z',
              createdAt: '2026-10-12T09:00:00.000Z',
            },
            {
              id: 'n3',
              kind: 'DAMAGE_REPORTED',
              title: 'Damage reported: Fridge',
              body: 'Minor · by Sample Cleaner',
              property: { id: 'p1', name: 'Sample Property' },
              entityType: 'DamageReport',
              entityId: 'd1',
              readAt: null,
              createdAt: '2026-10-11T09:00:00.000Z',
            },
          ]}
        />
      }
      onSignOut={() => undefined}
      allowAllProperties
    >
      <PageHeader
        eyebrow="Style guide"
        title="Components"
        description="Every core component and state, built from the design tokens."
        actions={
          <Button>
            <Plus aria-hidden className="size-4" /> Primary Action
          </Button>
        }
      />
      <GuideContext.Provider value={guide}>
        <div className="flex flex-col gap-5">
          <Card title="Buttons" description="Primary, secondary, quiet and danger; default, disabled and loading.">
            <div className="flex flex-col gap-3">
              {(['primary', 'secondary', 'quiet', 'danger'] as const).map((variant) => (
                <div key={variant} className="flex flex-wrap items-center gap-2">
                  <Button variant={variant}>{variant[0]!.toUpperCase() + variant.slice(1)}</Button>
                  <Button variant={variant} disabled>
                    Disabled
                  </Button>
                  <Button variant={variant} loading>
                    Saving
                  </Button>
                  <Button variant={variant} size="sm">
                    Small
                  </Button>
                </div>
              ))}
            </div>
          </Card>

          <Card title="Pills">
            <div className="flex flex-wrap gap-2">
              <Pill tone="dark">Out</Pill>
              <Pill tone="lavender">Low</Pill>
              <Pill tone="amber">In Progress</Pill>
              <Pill tone="sky">Stocked</Pill>
              <Pill tone="blue">Open</Pill>
              <Pill tone="neutral">Archived</Pill>
              <Pill tone="danger">Overdue</Pill>
              <Pill tone="rose">Airbnb</Pill>
              <Pill tone="sky">You Own This</Pill>
              <Pill tone="lavender" icon={<Sparkles />}>
                You Clean Here
              </Pill>
              <Pill plain>2 bedrooms</Pill>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <CleanStatusPill status="SCHEDULED" />
              <CleanStatusPill status="IN_PROGRESS" />
              <CleanStatusPill status="COMPLETE" />
              <CleanStatusPill status="CANCELLED" />
              <Pill tone="amber" size="sm" pulse>
                Now
              </Pill>
              <Pill tone="sky" size="sm">
                Done
              </Pill>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2 rounded-inner bg-primary p-4">
              <CleanStatusPill status="IN_PROGRESS" glass />
              <CleanStatusPill status="COMPLETE" glass />
              <Pill tone="amber" glass>
                Estimated
              </Pill>
            </div>
          </Card>

          <Card title="Form fields">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Property Name" hint="Internal nickname" required>
                <Input placeholder="e.g. Cedar Suite" />
              </Field>
              <Field label="Postal Code" error="Expected a Canadian postal code" required>
                <Input defaultValue="12345" />
              </Field>
              <Field label="Role">
                <Select
                  value={role}
                  onValueChange={setRole}
                  options={[
                    { value: 'CLEANER', label: 'Cleaner' },
                    { value: 'OWNER', label: 'Owner' },
                    { value: 'ADMIN', label: 'Admin (TruHost staff)', disabled: true },
                  ]}
                />
              </Field>
              <Field label="Disabled">
                <Input value="adam@example.test" disabled readOnly />
              </Field>
              <Field label="Notes" className="sm:col-span-2">
                <Textarea placeholder="Parking and building entry" />
              </Field>
            </div>
          </Card>

          <Card title="Table" description="Rows highlight on hover; loading, error and empty states below.">
            <Table>
              <THead>
                <tr>
                  <Th>Date</Th>
                  <Th>Vendor</Th>
                  <Th>Category</Th>
                  <Th align="right">Amount</Th>
                </tr>
              </THead>
              <TBody>
                <Tr interactive>
                  <Td>Oct 2</Td>
                  <Td>Sample Wholesale</Td>
                  <Td>
                    <Pill tone="lavender">Supplies</Pill>
                  </Td>
                  <Td align="right">$41.99</Td>
                </Tr>
                <Tr interactive>
                  <Td>Oct 4</Td>
                  <Td>Sample Hardware</Td>
                  <Td>
                    <Pill tone="blue">Repairs</Pill>
                  </Td>
                  <Td align="right">$22.19</Td>
                </Tr>
              </TBody>
            </Table>
            <div className="mt-4 grid gap-4 lg:grid-cols-3">
              {[
                { label: 'Loading', props: { loading: true, error: null, empty: false } },
                { label: 'Error', props: { loading: false, error: sampleError, empty: false } },
                { label: 'Empty', props: { loading: false, error: null, empty: true } },
              ].map(({ label, props }) => (
                <Card key={label} inner title={label}>
                  <Table>
                    <TBody>
                      <TableState columns={1} {...props} />
                    </TBody>
                  </Table>
                </Card>
              ))}
            </div>
          </Card>

          <div className="grid gap-5 lg:grid-cols-2">
            <Card
              title="Empty state: page"
              description="The page's main content. Sleeping guide; one per screen at most."
            >
              <EmptyState title="No properties yet" action={<Button>New Property</Button>}>
                Add the first property to start tracking bookings and cleans.
              </EmptyState>
            </Card>
            <Card title="Confirmation" description="Routine actions: saved, updated, sent.">
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <Button>Save Changes</Button>
                  <Confirmation>Saved</Confirmation>
                </div>
                <div className="flex items-center gap-3">
                  <Button>Send Invite</Button>
                  <Confirmation>Invite sent to sam@example.test</Confirmation>
                </div>
              </div>
            </Card>
            <Card
              title="Milestone"
              description="Celebrating guide, reserved for milestones (completing a clean, finalizing a statement)."
            >
              <SuccessNotice title="Clean complete. Nice work.">
                All 6 rooms photographed. The owner and TruHost have been told.
              </SuccessNotice>
            </Card>
            <Card title="Dialogs and errors">
              <div className="flex flex-col gap-3">
                <ErrorAlert error={sampleError} />
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" onClick={() => setDialog(true)}>
                    Open Dialog
                  </Button>
                  <Button variant="danger" onClick={() => setConfirm(true)}>
                    Confirm Dialog
                  </Button>
                </div>
              </div>
            </Card>
          </div>

          <Card
            title="Date pickers"
            description="Every date and month field: a stay (check-out shades the nights), a single date, a month, and the month stepper."
          >
            <div className="grid gap-4 @xl/content:grid-cols-2 @4xl/content:grid-cols-4">
              <Field label="Check-In" required>
                <DatePicker
                  value={stay.checkIn}
                  onChange={(checkIn) =>
                    setStay({
                      checkIn,
                      checkOut:
                        stay.checkOut && checkIn && stay.checkOut <= checkIn ? addDays(checkIn, 1) : stay.checkOut,
                    })
                  }
                  placeholder="Choose check-in"
                />
              </Field>
              <Field label="Check-Out" required>
                <DatePicker
                  value={stay.checkOut}
                  onChange={(checkOut) => setStay({ ...stay, checkOut })}
                  rangeStart={stay.checkIn || undefined}
                  min={stay.checkIn ? addDays(stay.checkIn, 1) : undefined}
                  placeholder="Choose check-out"
                />
              </Field>
              <Field label="Purchase Date" hint="The date on the receipt.">
                <DatePicker value={purchased} onChange={setPurchased} clearable />
              </Field>
              <Field label="Starting Month">
                <MonthPicker value={startMonth} onChange={setStartMonth} />
              </Field>
            </div>
            <div className="mt-4">
              <MonthStepper month={startMonth} onChange={setStartMonth} />
            </div>
          </Card>

          <Card
            title="KPI cards"
            description="Option A from docs/design/KpiCards.dc.html: no icons, the number leads, one small chart each. Board sample figures."
          >
            <div className="grid grid-cols-2 gap-3 @2xl/content:grid-cols-4 @2xl/content:gap-4">
              <KpiCard
                nested
                label="Gross revenue"
                value={<KpiMoney cents={285_600} />}
                support="From 5 stays"
                change={{ label: '+12%', direction: 'up', vs: 'Sep' }}
                chart={<StaysBar stays={SAMPLE_STAYS} />}
              />
              <KpiCard
                nested
                label="TruPlan fees earned"
                value={<KpiMoney cents={62_832} />}
                support="22% of gross"
                chart={<ShareBar shareBps={2200} />}
              />
              <KpiCard
                nested
                label="Nights booked"
                value={<KpiOf value={17} of={31} />}
                support="55% occupancy"
                chart={<NightsStrip month="2026-10" nightsByDay={SAMPLE_NIGHTS} />}
              />
              <KpiCard
                nested
                label="Avg. nightly earnings"
                value={<KpiMoney cents={16_800} />}
                support="Across 17 nights"
                chart={<NightlyRange lowCents={14_200} highCents={19_500} />}
              />
            </div>
          </Card>

          <Card
            title="Empty states: compact"
            description="Panels with nothing to show yet: the illustrations from docs/design/EmptyIcons.dc.html, with its wording."
          >
            <div className="grid gap-4 @3xl/content:grid-cols-2 @6xl/content:grid-cols-3">
              {(
                [
                  [
                    'Revenue breakdown',
                    <RevenueIllustration key="i" />,
                    'No revenue this month yet',
                    "Once a stay's payout is entered, you'll see how it splits between owners, fees and expenses.",
                    null,
                  ],
                  [
                    'Bookings',
                    <BookingsIllustration key="i" />,
                    'No stays this month',
                    'Add a booking and it appears here as a bar across its nights.',
                    'Add booking',
                  ],
                  [
                    'Receipts this month',
                    <ReceiptsIllustration key="i" />,
                    'No receipts yet',
                    "Upload a receipt as a PDF or photo and it's filed against this property.",
                    'Upload receipt',
                  ],
                  [
                    'Expenses',
                    <ExpensesIllustration key="i" />,
                    'No expenses recorded',
                    "Restocks and repairs you pay for show up here and come off the owner's net.",
                    'Add expense',
                  ],
                  [
                    'Coming up',
                    <ComingUpIllustration key="i" />,
                    'Nothing in the next 14 days',
                    "Check-ins and check-outs will be listed here as they're booked.",
                    null,
                  ],
                  [
                    'Needs attention',
                    <AllClearIllustration key="i" />,
                    'All clear',
                    'No missing payouts, receipts or plans. Anything that needs you will show up here.',
                    null,
                  ],
                ] as const
              ).map(([panel, illustration, title, text, action]) => (
                <div
                  key={panel}
                  className="flex flex-col gap-2.5 rounded-[18px] border border-line bg-surface px-[22px] py-5"
                >
                  <p className="text-base font-bold text-ink">{panel}</p>
                  <EmptyState
                    size="compact"
                    illustration={illustration}
                    title={title}
                    action={action && <Button variant="secondary">{action}</Button>}
                  >
                    {text}
                  </EmptyState>
                </div>
              ))}
            </div>
          </Card>

          <Card
            title="Property cards"
            description="Cover photo (or initials), status and the month's figures: with a photo, without, loading, archived."
          >
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-4">
              <PropertyCard
                property={{
                  id: 'a',
                  name: 'Cedar Suite',
                  location: '1 Sample St, Chilliwack',
                  archived: false,
                  hasPlan: true,
                  photoUrl: SAMPLE_PHOTO,
                }}
                figures={{ occupancyBps: 7200, grossCents: 431_000 }}
                index={0}
                revenueLabel="Gross, Oct"
                onEdit={() => setPropertyDialog('edit')}
              />
              <PropertyCard
                property={{
                  id: 'b',
                  name: 'Lakeview Cabin',
                  location: '2 Sample Rd, Cultus Lake',
                  archived: false,
                  hasPlan: false,
                  photoUrl: null,
                }}
                figures={{ occupancyBps: 833, grossCents: 0 }}
                index={1}
                revenueLabel="Gross, Oct"
              />
              <PropertyCard
                property={{
                  id: 'c',
                  name: 'Garden Loft',
                  location: '3 Sample Ave, Chilliwack',
                  archived: false,
                  hasPlan: null,
                  photoUrl: null,
                }}
                figures="loading"
                index={2}
                revenueLabel="Gross, Oct"
              />
              <PropertyCard
                property={{
                  id: 'd',
                  name: 'Old Barn',
                  location: '4 Sample Ln, Agassiz',
                  archived: true,
                  hasPlan: null,
                  photoUrl: null,
                }}
                figures={null}
                index={3}
                revenueLabel="Gross, Oct"
              />
            </div>
          </Card>

          <Card
            title="Property screens"
            description="Details summary, the add/edit form, both delete outcomes and the add expense form (sample data, nothing is saved)."
          >
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => setPropertyDialog('new')}>
                  New Property Form
                </Button>
                <Button variant="secondary" onClick={() => setPropertyDialog('edit')}>
                  Edit Property Form
                </Button>
                <Button variant="danger" onClick={() => setDeleteDialog('allowed')}>
                  Delete (No Records)
                </Button>
                <Button variant="danger" onClick={() => setDeleteDialog('blocked')}>
                  Delete (Has Records)
                </Button>
                <Button variant="secondary" onClick={() => setExpenseDialog(true)}>
                  Add Expense Form
                </Button>
              </div>
              <PropertyDetailsCard property={sampleProperty} onEdit={() => setPropertyDialog('edit')} />
              {expenseDialog && (
                <ExpenseDialog
                  onClose={() => setExpenseDialog(false)}
                  properties={[{ id: 'a', name: sampleProperty.name }]}
                />
              )}
            </div>
            <PropertyDialog
              property={propertyDialog === 'edit' ? sampleProperty : null}
              open={propertyDialog !== null}
              onOpenChange={(open) => !open && setPropertyDialog(null)}
            />
            <DeletePropertyDialog
              property={sampleProperty}
              open={deleteDialog !== null}
              onOpenChange={(open) => !open && setDeleteDialog(null)}
              onArchive={() => undefined}
              onDeleted={() => setDeleteDialog(null)}
              preview={
                deleteDialog === 'blocked'
                  ? { allowed: false, bookings: 14, expenses: 6, receipts: 5, damageReports: 0, statements: 0 }
                  : { allowed: true, bookings: 0, expenses: 0, receipts: 0, damageReports: 0, statements: 0 }
              }
            />
          </Card>

          <div className="grid gap-5 lg:grid-cols-2">
            <CoverPhotoCard property={sampleProperty} sceneIndex={0} />
            <CoverPhotoCard property={{ ...sampleProperty, coverPhoto: null }} sceneIndex={0} />
          </div>

          {/* The admin property page's top row: the cover photo grows to Details' height. */}
          <div data-preview="property-top" className="@container/content">
            <div className="grid gap-6 @[68.75rem]/content:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
              <CoverPhotoCard property={{ ...sampleProperty, coverPhoto: null }} sceneIndex={0} />
              <PropertyDetailsCard property={sampleProperty} onEdit={() => setPropertyDialog('edit')} />
            </div>
          </div>

          <Card
            title="Guides"
            description="The three guides in 3D. The picker sets the guide used by the page empty state and the milestone above."
          >
            <div className="flex flex-col gap-6">
              <div className="max-w-2xl">
                <GuidePicker value={guide} onChange={setGuide} firstName="Sam" />
              </div>
              <div className="grid grid-cols-1 gap-3 @2xl/content:grid-cols-3">
                {GUIDE_CHARACTERS.map((character) => (
                  <figure
                    key={character}
                    className="flex flex-col gap-2 rounded-inner bg-surface shadow-card-inner p-3"
                  >
                    <div
                      className="grid aspect-square place-items-center rounded-[12px]"
                      style={{ backgroundColor: GUIDES[character].tint }}
                    >
                      <Guide character={character} size={168} />
                    </div>
                    <figcaption className="px-1 font-bold">{GUIDES[character].name}</figcaption>
                    <p className="px-1 text-xs text-muted">{guideLabel(character)}</p>
                  </figure>
                ))}
              </div>
            </div>
          </Card>
        </div>
      </GuideContext.Provider>
      <Dialog
        open={dialog}
        onOpenChange={setDialog}
        title="Edit room"
        description="Rooms appear in the cleaner’s photo checklist."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog(false)}>
              Cancel
            </Button>
            <Button onClick={() => setDialog(false)}>Save</Button>
          </>
        }
      >
        <Field label="Room Name">
          <Input defaultValue="Primary bedroom" />
        </Field>
      </Dialog>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Archive Cedar Suite?"
        description="It will be hidden from lists. Owners keep access to its history."
        confirmLabel="Archive Property"
        destructive
        pending={false}
        error={sampleError}
        onConfirm={() => setConfirm(false)}
      />
    </AppShell>
  );
}
