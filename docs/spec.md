# TruHost: Technical Spec

Status: **Phase 1 built; answers to all open questions applied** (2026-10-06) (revised 2026-10-05 with answers to the
blocking questions). Items marked **[N#]** are open but non-blocking questions
([§9](#9-open-questions-non-blocking)). Items marked **[A#]** are assumptions
([§8](#8-assumptions)).

Contents:

1. [Domain overview](#1-domain-overview)
2. [Money flow](#2-money-flow)
3. [Data model (Prisma)](#3-data-model-prisma)
4. [Computed metrics and statements](#4-computed-metrics-and-statements)
5. [Cross-cutting API design](#5-cross-cutting-api-design)
6. [REST API surface](#6-rest-api-surface)
7. [Permissions matrix](#7-permissions-matrix)
8. [Assumptions](#8-assumptions)
9. [Open questions (non-blocking)](#9-open-questions-non-blocking)
10. [Build order](#10-build-order)
11. [Decision log](#11-decision-log)

---

## 1. Domain overview

- **Single tenant** [A1]. One company (TruHost) with many properties, so
  there is no `Organization` table.
- **Admin** is a company-wide role stored on `User.staffRole`, not a
  per-property membership. Admins see every property.
- **Owner** and **Cleaner** are per-property roles stored in `Membership`.
  One user can hold several. In particular, **an admin can also hold an
  OWNER membership**. That is the starting state: TruHost's own Airbnb is the
  first property, and the admin owns it. Access is the union of the user's
  roles. The web app shows the owner view to anyone with an OWNER membership,
  admins included.
- **Bookings** produce **cleans**: each GUEST or OWNER_STAY checkout creates a
  turnover `Clean`. Cancelling or moving a booking updates or cancels its clean
  in the same transaction.
- **Each property has a default cleaner.** New cleans are assigned to them,
  and an admin can override the assignment per clean. A cleaner can start a
  clean any time on its scheduled day.
- **Each completed clean is owed to its cleaner.** The amount defaults from
  the property's rate. An admin records payments, which flips cleans to paid.
  A payment can be voided with a reason, but never deleted.
- **Owner stays are cleaned at the owner's expense.** When the turnover clean
  after an OWNER_STAY completes, the API adds an owner-borne CLEANING expense
  at the property's standard cleaning fee.
- **Owners are paid monthly** through an `OwnerStatement` per property per
  month: DRAFT → FINALIZED → RELEASED. Finalizing locks that month's bookings
  and expenses. Later corrections are adjustment lines on the next
  statement.
- **Revenue figures are never entered.** They are computed from bookings,
  expenses, adjustments and the plan. The one exception is a FINALIZED
  statement, which keeps a server-computed copy of its lines and totals so the
  document can never change after it has been issued ([§4](#4-computed-metrics-and-statements)).

## 2. Money flow

```
Airbnb ──payout──▶ TruHost
                   │
                   ├─ guest cleaning fee ─▶ TruHost revenue ─▶ pays cleaner (cleaner pay per clean)
                   │
                   └─ owner gross = payout − cleaning fee
                          − TruPlan fee (22% of the month's owner gross) ─▶ TruHost revenue
                          − owner-borne expenses (receipted purchases, e.g. supply restocks)
                          − owner-stay cleaning fees ─▶ TruHost revenue ─▶ pays cleaner
                          ± adjustments (corrections to finalized months)
                          = owner net ─▶ released to owner (statement RELEASED)
```

- An admin enters, per booking, the **payout received** and the **guest
  cleaning fee charged**. Airbnb's host fee is never entered or shown.
- **Owners absorb Airbnb's fee on the cleaning fee.** Airbnb charges its host
  fee on the cleaning fee too, but owner gross is still payout minus the
  _full_ cleaning fee.
- **Supplies**: TruHost restocks and records each purchase as an owner-borne
  SUPPLIES expense with a receipt.
- **TruPlan**: 22% of the month's owner gross. Plans stay versioned through
  `PropertyPlan`, so the rate can change later.
- **Taxes**: TruHost is not GST-registered and takes no direct bookings. Tax
  fields exist in the model, but the API rejects non-null values unless
  `TAX_FIELDS_ENABLED=true`, and the UI hides them.
- **No client invoices.** The monthly statement is the document. Stripe
  Invoicing is dropped.

---

## 3. Data model (Prisma)

Conventions:

- IDs are UUIDv7 (`@default(uuid(7)) @db.Uuid`).
- Money is `Int` cents (CAD) and rates are `Int` basis points. Sums happen in
  SQL as `bigint` or in JS with safe-integer checks.
- Stay dates and months are `@db.Date` (property-local calendar days).
  Instants are `@db.Timestamptz` (UTC).
- Anything referenced by money, documents or evidence is soft-deleted
  (`archivedAt`, `voidedAt` or `revokedAt`). Nothing is hard-deleted.
- `///` comments explain non-obvious fields and carry into `schema.prisma`.
- Constraints Prisma can't express are raw SQL in migrations
  ([table below](#constraints-added-as-raw-sql)).

```prisma
// ───────────────────────── Identity & access ─────────────────────────  (Phase 1)

enum StaffRole {
  ADMIN
}

enum UserStatus {
  INVITED      /// Created by an admin (or the bootstrap CLI). Clerk account not yet linked.
  ACTIVE
  DEACTIVATED
}

model User {
  id            String     @id @default(uuid(7)) @db.Uuid
  /// Null until first sign-in. Linked on the first authenticated request by matching Clerk's verified email.
  clerkUserId   String?    @unique
  /// Stored lower-cased. Unique.
  email         String     @unique
  firstName     String
  lastName      String
  phone         String?
  /// Null means not staff. Company-wide. Owner and cleaner access is in Membership.
  staffRole     StaffRole?
  status        UserStatus @default(INVITED)
  deactivatedAt DateTime?  @db.Timestamptz
  /// The guide character the user picked in Settings. A display preference only.
  guide         Guide      @default(SAGE)
  /// Profile photo: one small AVATAR file (256px JPEG made in the browser). Replacing or removing it deletes the
  /// old StoredFile row and its object, so each person has at most one.
  avatarFileId  String?    @unique @db.Uuid
  /// Settings → Preferences. First day of the week in calendars: 0 = Sunday, 1 = Monday (CHECK).
  weekStartsOn  Int        @default(0)
  motion        MotionPreference @default(SYSTEM)
  createdAt     DateTime   @default(now()) @db.Timestamptz
  updatedAt     DateTime   @updatedAt @db.Timestamptz
}

/// SYSTEM follows the device's reduced-motion setting; REDUCED turns animation off in TruHost regardless.
enum MotionPreference {
  SYSTEM
  REDUCED
}

/// Settings → Notifications: one row per category the user changed from its default. The catalogue (which roles
/// see a category, its channels and defaults) is NOTIFICATION_CATALOGUE in packages/shared. Supply alerts are
/// sent; each other category starts with the feature it's about, reading these choices.
enum NotificationCategory {
  SUPPLY_ALERTS
  INVITE_ACCEPTED
  WEEKLY_SUMMARY
  STATEMENT_RELEASED
  CLEAN_ASSIGNED
  PAYMENT_RECORDED
}

model NotificationSetting {
  userId    String               @db.Uuid
  category  NotificationCategory
  email     Boolean
  inApp     Boolean
  updatedAt DateTime             @updatedAt @db.Timestamptz

  @@id([userId, category])
}

/// The three guide characters (docs/design/Mascots.dc.html).
enum Guide {
  SAGE
  JUNIPER
  PIP
}

enum InviteStatus {
  PENDING
  ACCEPTED
  REVOKED
}

model Invite {
  id                String       @id @default(uuid(7)) @db.Uuid
  userId            String       @db.Uuid
  /// Clerk invitation id (created with notify: false, so Clerk sends no email). Its ticket URL is what we email.
  /// Used to revoke and resend. Null if Clerk was skipped (dev bootstrap without a key).
  clerkInvitationId String?      @unique
  /// Resend message id of the last invite email, for delivery troubleshooting. Null if not sent.
  emailMessageId    String?
  lastSentAt        DateTime?    @db.Timestamptz
  status            InviteStatus @default(PENDING)
  invitedById       String?      @db.Uuid /// Null for the bootstrap CLI.
  acceptedAt        DateTime?    @db.Timestamptz
  revokedAt         DateTime?    @db.Timestamptz
  createdAt         DateTime     @default(now()) @db.Timestamptz
}

enum MembershipRole {
  OWNER
  CLEANER
}

/// The single source of property-scoped access. Every non-admin query is scoped through this table.
model Membership {
  id          String         @id @default(uuid(7)) @db.Uuid
  userId      String         @db.Uuid
  propertyId  String         @db.Uuid
  role        MembershipRole
  createdById String?        @db.Uuid
  createdAt   DateTime       @default(now()) @db.Timestamptz
  /// Soft revoke keeps a history of who had access when.
  revokedAt   DateTime?      @db.Timestamptz
  revokedById String?        @db.Uuid

  @@index([userId, revokedAt])
  @@index([propertyId, role])
  // + partial unique (userId, propertyId, role) WHERE revokedAt IS NULL
}

// ───────────────────────── Properties ─────────────────────────  (Phase 1)

model Property {
  id                           String    @id @default(uuid(7)) @db.Uuid
  name                         String    /// Internal nickname, e.g. "Kits 2BR".
  description                  String?   /// Up to 1000 characters.
  /// Layout; null = not entered. Full and half bathrooms counted separately, as listings do. CHECK: sane ranges.
  bedrooms                     Int?
  bathrooms                    Int?
  halfBathrooms                Int?
  maxGuests                    Int?
  /// Public listing pages: https, on that platform's domain (checked in the API).
  airbnbUrl                    String?
  vrboUrl                      String?
  bookingComUrl                String?
  addressLine1                 String
  addressLine2                 String?
  city                         String
  province                     String    @default("BC")
  postalCode                   String
  country                      String    @default("CA")
  /// IANA zone. Used to turn dates and times into instants and to bucket months.
  timeZone                     String    @default("America/Vancouver")
  /// Default "HH:mm" times used to build clean windows.
  checkInTime                  String    @default("16:00")
  checkOutTime                 String    @default("11:00")
  /// BC Short-Term Rental Registry number (platforms must display it).
  provincialRegistrationNumber String?
  /// Municipal business licence, separate from the provincial number.
  businessLicenceNumber        String?
  /// The owner's name as TruHost knows it (free text, set by admins). Admins and the property's owners see it; cleaners don't.
  ownerName                    String?
  // No lockbox or door codes are stored in the app (decision 2026-10-06). See §10 "Later".
  /// Cleaner assigned to new cleans by default. Must hold an active CLEANER membership here; cleared when that
  /// membership is revoked. Admins can override per clean.
  defaultCleanerId             String?   @db.Uuid
  /// Cleaning fee normally charged to guests. Used as the owner-borne expense after an OWNER_STAY.
  standardCleaningFeeCents     Int       @default(0)
  /// Default amount owed to the cleaner per turnover. Copied onto each Clean at creation.
  defaultCleanerPayCents       Int       @default(0)
  archivedAt                   DateTime? @db.Timestamptz
  /// Current cover photo (one of this property's PropertyPhotos; trigger-enforced). Null = none.
  coverPhotoId                 String?   @unique @db.Uuid
  createdAt                    DateTime  @default(now()) @db.Timestamptz
  updatedAt                    DateTime  @updatedAt @db.Timestamptz
}

/// A property's photo as two JPEG renditions made in the browser: large (long edge ≤ 1600px) for the property page
/// and card-sized (≤ 640px) for lists. Never updated or deleted (trigger); a new cover is a new row, and the old one
/// stays as history. Both files must be VERIFIED PROPERTY_PHOTO uploads of the same property (trigger).
model PropertyPhoto {
  id           String   @id @default(uuid(7)) @db.Uuid
  propertyId   String   @db.Uuid
  fileId       String   @unique @db.Uuid /// Large rendition.
  thumbFileId  String   @unique @db.Uuid /// Card rendition. CHECK: differs from fileId.
  uploadedById String   @db.Uuid
  createdAt    DateTime @default(now()) @db.Timestamptz
}

enum RoomType {
  BEDROOM
  BATHROOM
  HALF_BATH
  KITCHEN
  LIVING      /// "Living room"
  DINING      /// "Dining room"
  LAUNDRY
  ENTRY
  OFFICE
  PATIO_DECK  /// "Patio/Deck" (was OUTDOOR)
  HOT_TUB
  GARAGE
  OTHER       /// Needs a label (CHECK)
}

/// A room's name is derived, never stored (roomDisplayNames in packages/shared):
/// - the only room of its type: the type ("Kitchen");
/// - several of a type: the room's own stored number ("Bedroom 2"), which never changes with the walkthrough order;
/// - with a label: type · label ("Bedroom · Primary", "Other · Wine cellar").
/// Numbers are given once, at creation: the smallest number no room of that type on the property holds, deleted rooms
/// included (they keep theirs with their photos), so a number never moves to another room. A label hides the number
/// but keeps it; changing type takes the next free number of the new type. Reordering and deleting never rename.
/// No two active rooms of a property share a name: checked under a lock on the property row (409 ROOM_NAME_TAKEN),
/// and backed by unique indexes on (propertyId, type, lower(label)) for active labelled rooms and on
/// (propertyId, type, number) for all rooms.
model Room {
  id         String    @id @default(uuid(7)) @db.Uuid
  propertyId String    @db.Uuid
  type       RoomType
  label      String?   /// Optional ("Primary", "Ensuite", "Loft"); tidy, ≤ 60 characters (CHECK).
  number     Int       /// Given at creation (next free for the type); ≥ 1. Shown when there are several of the type.
  position   Int       @default(0) /// Walkthrough order: the cleaner's photo checklist and the owner's photo view.
  /// Archived ("deleted") rooms leave the walkthrough and the name checks but keep their historic photos.
  archivedAt DateTime? @db.Timestamptz
  createdAt  DateTime  @default(now()) @db.Timestamptz

  /// Target of CleanPhoto's composite FK, which proves the room belongs to the clean's property.
  @@unique([propertyId, id])
}

// ───────────────────────── Plans ─────────────────────────  (Phase 1)

/// A management plan, e.g. TruPlan at 2200 bps. The rate is immutable once any PropertyPlan references it, so past
/// statements stay reproducible. A new rate means a new plan.
model Plan {
  id               String    @id @default(uuid(7)) @db.Uuid
  name             String    @unique
  description      String?
  /// Management fee in basis points of the month's owner gross (2200 = 22%).
  managementFeeBps Int
  archivedAt       DateTime? @db.Timestamptz
  createdAt        DateTime  @default(now()) @db.Timestamptz
}

/// Which plan applied to a property from which month. Starts on the 1st of a month so every statement month has exactly
/// one rate.
model PropertyPlan {
  id            String    @id @default(uuid(7)) @db.Uuid
  propertyId    String    @db.Uuid
  planId        String    @db.Uuid
  effectiveFrom DateTime  @db.Date  /// CHECK: day = 1
  effectiveTo   DateTime? @db.Date  /// Exclusive. CHECK: day = 1. Null means current.
  createdById   String?   @db.Uuid
  createdAt     DateTime  @default(now()) @db.Timestamptz
  // + EXCLUDE USING gist (propertyId WITH =, daterange(effectiveFrom, effectiveTo) WITH &&)
}

// ───────────────────────── Bookings ─────────────────────────  (Phase 2)

enum BookingSource {
  MANUAL
  ICAL
  PMS
}

enum BookingChannel {
  AIRBNB
  VRBO
  BOOKING_COM
  DIRECT
  OTHER
}

enum BookingKind {
  GUEST       /// Revenue stay.
  OWNER_STAY  /// Owner using the property. Not revenue, but still gets a turnover clean.
  BLOCK       /// Maintenance or hold. No clean by default.
}

enum BookingStatus {
  CONFIRMED
  CANCELLED
}

model Booking {
  id                    String         @id @default(uuid(7)) @db.Uuid
  propertyId            String         @db.Uuid
  /// How the record got here (rule 3). Separate from channel.
  source                BookingSource
  /// Where the guest booked.
  channel               BookingChannel
  kind                  BookingKind    @default(GUEST)
  status                BookingStatus  @default(CONFIRMED)
  /// Platform confirmation code or iCal UID. (propertyId, source, externalId) is unique, so sync is idempotent.
  externalId            String?
  checkInDate           DateTime       @db.Date
  checkOutDate          DateTime       @db.Date /// nights = checkOutDate − checkInDate. CHECK (checkOut > checkIn).
  checkInTimeOverride   String?        /// Early check-in. Feeds the clean window.
  checkOutTimeOverride  String?        /// Late checkout. Feeds the clean window.
  guestName             String?        /// PII. Admin-only (hidden from owners and cleaners).
  guestCount            Int?

  // Money. Nullable because iCal bookings arrive without amounts. Null means "not entered", which is not 0.
  /// What the channel actually paid TruHost for this stay, after the channel's host fee.
  payoutCents           Int?
  /// Cleaning fee charged to the guest. TruHost revenue. Subtracted from payout to get owner gross.
  /// CHECK (guestCleaningFeeCents <= payoutCents).
  guestCleaningFeeCents Int?
  /// Guest-paid taxes. Must be null unless TAX_FIELDS_ENABLED. Never revenue.
  taxesCollectedCents   Int?

  cancelledAt           DateTime?      @db.Timestamptz
  cancellationNote      String?
  notes                 String?
  enteredById           String?        @db.Uuid /// Null for iCal or PMS records.
  /// Optimistic concurrency. A stale version on PATCH returns 409.
  version               Int            @default(0)
  createdAt             DateTime       @default(now()) @db.Timestamptz
  updatedAt             DateTime       @updatedAt @db.Timestamptz

  @@unique([propertyId, source, externalId])
  @@index([propertyId, checkInDate])
  @@index([propertyId, checkOutDate])
  // + EXCLUDE USING gist (propertyId WITH =, daterange(checkInDate, checkOutDate, '[)') WITH &&)
  //     WHERE (status = 'CONFIRMED')
  //   See "Booking overlap rules" below.
}

// ───────────────────────── iCal staging ─────────────────────────  (Phase 6)

/// One feed per channel listing. Anyone with the URL can read availability, so it is encrypted at rest and admin-only.
model IcalFeed {
  id            String         @id @default(uuid(7)) @db.Uuid
  propertyId    String         @db.Uuid
  channel       BookingChannel
  urlEncrypted  String
  active        Boolean        @default(true)
  lastFetchedAt DateTime?      @db.Timestamptz
  lastError     String?
  createdAt     DateTime       @default(now()) @db.Timestamptz
}

enum IcalImportState {
  PENDING    /// Fetched, not yet processed.
  APPLIED    /// Created or updated a Booking without conflict.
  CONFLICT   /// Overlaps or duplicates an existing booking. Waiting for an admin.
  RESOLVED   /// Admin linked, replaced or ignored it.
  IGNORED    /// Auto-ignored (e.g. unchanged re-fetch of an applied event).
}

/// Every iCal event lands here first. Sync never writes a conflicting Booking, so it can't trip the overlap constraint.
model IcalImport {
  id                String          @id @default(uuid(7)) @db.Uuid
  feedId            String          @db.Uuid
  propertyId        String          @db.Uuid
  uid               String          /// iCal UID.
  kind              BookingKind     /// Reservation → GUEST, "Not available" → BLOCK.
  checkInDate       DateTime        @db.Date
  checkOutDate      DateTime        @db.Date
  rawSummary        String?
  /// SHA-256 of the normalised event. An unchanged re-fetch is a no-op.
  eventHash         String
  state             IcalImportState @default(PENDING)
  /// Booking this event created or updated (APPLIED), or was linked to (RESOLVED).
  bookingId         String?         @db.Uuid
  /// The existing booking(s) it clashed with, for the review screen.
  conflictBookingIds String[]       @db.Uuid
  /// e.g. OVERLAP, POSSIBLE_DUPLICATE, CANCELLED_IN_FINALIZED_MONTH, DATES_CHANGED_IN_FINALIZED_MONTH
  conflictReason    String?
  resolvedById      String?         @db.Uuid
  resolvedAt        DateTime?       @db.Timestamptz
  resolution        String?         /// LINK | REPLACE | IGNORE
  createdAt         DateTime        @default(now()) @db.Timestamptz

  @@index([propertyId, state])
  @@index([feedId, uid])
}

// ───────────────────────── Expenses & receipts ─────────────────────────  (Phase 2)

enum ExpenseCategory {
  CLEANING            /// Owner-stay cleans (system-created).
  SUPPLIES            /// Restocks bought by TruHost.
  REPAIRS_MAINTENANCE
  FURNISHINGS
  UTILITIES
  INTERNET
  SUBSCRIPTIONS       /// Streaming and other services for guests (Netflix, Disney+, Spotify …).
  LICENSING_PERMITS
  INSURANCE
  STRATA
  OTHER
}

enum ExpenseBearer {
  OWNER    /// Deducted on the owner statement. MANUAL ones must have a receipt before the month can be finalized.
  TRUHOST  /// TruHost's own cost for this property. Not shown to owners.
}

enum ExpenseSource {
  MANUAL            /// Entered by an admin. If owner-borne, needs a receipt before its month can be finalized.
  OWNER_STAY_CLEAN  /// Created by the API when an owner-stay clean completes. The clean is its evidence; no receipt needed.
}

model Expense {
  id            String          @id @default(uuid(7)) @db.Uuid
  propertyId    String          @db.Uuid
  category      ExpenseCategory
  bearer        ExpenseBearer   @default(OWNER)
  source        ExpenseSource   @default(MANUAL)
  /// The owner-stay clean that generated this expense. Unique, so one clean produces at most one charge.
  cleanId       String?         @unique @db.Uuid
  /// Purchase date: the date on the receipt (for a system-created cleaning charge, the clean's date). Decides which
  /// statement month it lands in.
  incurredOn    DateTime        @db.Date
  vendor        String?
  description   String
  /// Total paid, including any tax. This is what is deducted. CHECK (>= 0).
  amountCents   Int
  /// Tax breakdown. Must be null unless TAX_FIELDS_ENABLED.
  gstCents      Int?
  pstCents      Int?
  enteredById   String          @db.Uuid
  /// Void instead of delete. Voided rows are excluded from all money computations.
  voidedAt      DateTime?       @db.Timestamptz
  voidedById    String?         @db.Uuid
  voidReason    String?
  version       Int             @default(0)
  createdAt     DateTime        @default(now()) @db.Timestamptz
  updatedAt     DateTime        @updatedAt @db.Timestamptz

  @@index([propertyId, incurredOn])
}

/// A receipt document. Usually attached to an expense. Several receipts per expense are allowed (e.g. a multi-page
/// invoice).
model Receipt {
  id           String    @id @default(uuid(7)) @db.Uuid
  propertyId   String    @db.Uuid
  expenseId    String?   @db.Uuid
  fileId       String    @unique @db.Uuid
  receiptDate  DateTime  @db.Date
  description  String?
  uploadedById String    @db.Uuid
  voidedAt     DateTime? @db.Timestamptz
  voidedById   String?   @db.Uuid
  voidReason   String?
  createdAt    DateTime  @default(now()) @db.Timestamptz
}

// ───────────────────────── Owner statements ─────────────────────────  (Phase 2b, built 2026-10-15)

enum StatementStatus {
  DRAFT      /// Computed live on every read; only the row (and its adjustments) is stored.
  FINALIZED  /// Lines and totals copied in. The month's bookings and expenses are locked.
  RELEASED   /// Paid out; the PDF is stored. Nothing changes after this.
}

/// One per property per month. A DRAFT holds no figures: reporting/statement.ts computes them live.
model OwnerStatement {
  id                     String          @id @default(uuid(7)) @db.Uuid
  propertyId             String          @db.Uuid
  /// First day of the month this statement covers.
  periodMonth            DateTime        @db.Date
  status                 StatementStatus @default(DRAFT)

  // Server-computed copy taken at finalize. Never entered by a person. Null while DRAFT (CHECK).
  managementFeeBps       Int?            /// Plan rate in force for the month, copied.
  planName               String?
  nightsBooked           Int?
  grossCents             Int?
  managementFeeCents     Int?
  expensesCents          Int?            /// Owner-borne expenses purchased in the month.
  ownerStayCleaningCents Int?            /// Standard cleaning fee × owner stays checking out in the month.
  adjustmentsCents       Int?            /// Signed.
  netCents               Int?            /// Signed. Release refuses a negative net (N5).
  calcVersion            Int?            /// Version of reporting/statement.ts that produced the copy.

  createdById            String          @db.Uuid
  finalizedAt            DateTime?       @db.Timestamptz
  finalizedById          String?         @db.Uuid
  /// Date the money was sent (business date, entered by the admin). Distinct from releasedAt.
  releasedOn             DateTime?       @db.Date
  releasedAt             DateTime?       @db.Timestamptz
  releasedById           String?         @db.Uuid
  /// e-Transfer or bank reference, for reconciliation.
  paymentReference       String?
  /// The PDF rendered at release (STATEMENT_PDF file, stored in R2 with its SHA-256).
  pdfFileId              String?         @unique @db.Uuid
  createdAt              DateTime        @default(now()) @db.Timestamptz
  updatedAt              DateTime        @updatedAt @db.Timestamptz

  @@unique([propertyId, periodMonth])
  @@unique([propertyId, id])            /// Target of the adjustments' composite FKs.
}

enum StatementLineKind {
  STAY                 /// Owner gross allocated to this month (positive, or 0 while the payout is pending).
  EXPENSE              /// Negative.
  OWNER_STAY_CLEANING  /// Negative.
  ADJUSTMENT           /// Signed.
}

/// Immutable copy written at finalize (trigger). What a finalized statement shows and prints.
model OwnerStatementLine {
  id             String            @id @default(uuid(7)) @db.Uuid
  statementId    String            @db.Uuid
  kind           StatementLineKind
  bookingId      String?           @db.Uuid
  expenseId      String?           @db.Uuid
  adjustmentId   String?           @unique @db.Uuid
  date           DateTime          @db.Date   /// Stay: check-in. Expense: purchase date. Adjustment: day added.
  endDate        DateTime?         @db.Date   /// Stays and owner-stay cleaning: check-out.
  channel        BookingChannel?
  category       ExpenseCategory?
  description    String
  detail         String?                      /// Vendor; "Corrects August 2026".
  nights         Int?                         /// Stays: nights in this month …
  totalNights    Int?                         /// … and in the whole stay (the per-night split).
  stayGrossCents Int?                         /// Stays: owner gross of the whole stay.
  cancelled      Boolean           @default(false)
  payoutPending  Boolean           @default(false)  /// Finalized at $0 with the admin's confirmation.
  amountCents    Int                          /// Signed, from the owner's point of view.
  sortOrder      Int
  // + trigger: insert only while the statement is a DRAFT; reject UPDATE and DELETE
}

/// A line an admin adds to a DRAFT statement: amount and a required reason, usually a correction to an earlier,
/// finalized month (linked). Flat: it changes the net directly, outside the fee base (decision 2026-10-15).
model StatementAdjustment {
  id                  String    @id @default(uuid(7)) @db.Uuid
  propertyId          String    @db.Uuid
  statementId         String    @db.Uuid  /// The draft it is on (same property: composite FK).
  amountCents         Int                 /// Signed (+ the owner receives more). Never 0.
  reason              String              /// 1–500 characters.
  correctsStatementId String?   @db.Uuid  /// An earlier, finalized statement (same property: composite FK).
  createdById         String    @db.Uuid
  createdAt           DateTime  @default(now()) @db.Timestamptz
  voidedAt            DateTime? @db.Timestamptz /// Only while its statement is a DRAFT.
  voidedById          String?   @db.Uuid
  voidReason          String?
  // + trigger: insert or void only while the statement is a DRAFT; never deleted
}

// ───────────────────────── Files ─────────────────────────  (Phase 2)

enum FilePurpose {
  RECEIPT
  CLEAN_PHOTO
  DAMAGE_PHOTO
  STATEMENT_PDF  /// Rendered by the API at release; never uploaded by a client.
  PROPERTY_PHOTO /// Cover photo renditions; JPEG only, at most 5 MB each.
  AVATAR         /// Profile photo; JPEG only, at most 1 MB. Not property-scoped: key users/{userId}/avatar/{id}.
}

enum FileStatus {
  PENDING   /// Upload URL issued. Object may not exist yet.
  VERIFIED  /// Object exists in R2 with the declared size, type and SHA-256.
}

/// Every R2 object. Access is decided by the domain row it's attached to (Receipt, CleanPhoto, DamagePhoto,
/// PropertyPhoto), never by this row alone.
model StoredFile {
  id               String      @id @default(uuid(7)) @db.Uuid
  purpose          FilePurpose
  /// Scoping key and R2 key prefix: properties/{propertyId}/{purpose}/{id}. Null exactly for AVATAR (CHECK).
  propertyId       String?     @db.Uuid
  r2Key            String      @unique
  contentType      String      /// Allow-listed: image/jpeg, image/png, image/heic, image/webp, application/pdf.
  sizeBytes        Int
  /// Hex SHA-256 declared by the client and enforced by R2 via x-amz-checksum-sha256 on the presigned PUT.
  sha256           String
  status           FileStatus  @default(PENDING)
  uploadedById     String      @db.Uuid
  /// Server time the upload was authorised. Evidence timestamp.
  createdAt        DateTime    @default(now()) @db.Timestamptz
  /// Server time the object was confirmed in R2.
  verifiedAt       DateTime?   @db.Timestamptz
  /// Device-reported capture time. Untrusted, context only.
  clientCapturedAt DateTime?   @db.Timestamptz
  originalFilename String?

  @@index([status, createdAt]) /// Nightly purge of PENDING rows older than 24h.
}

// ───────────────────────── Cleaning & cleaner pay ─────────────────────────  (Phase 3)

enum CleanKind {
  TURNOVER  /// Auto-created from a booking's checkout.
  ADHOC     /// Admin-created (deep clean, inspection).
}

enum CleanStatus {
  SCHEDULED
  IN_PROGRESS
  COMPLETE
  CANCELLED   /// The triggering booking was cancelled.
}

model Clean {
  id                String      @id @default(uuid(7)) @db.Uuid
  propertyId        String      @db.Uuid
  kind              CleanKind
  /// The stay whose checkout triggers this clean. One turnover per booking.
  bookingId         String?     @unique @db.Uuid
  scheduledDate     DateTime    @db.Date
  /// The window (check-out to the next check-in) is not stored: the API works it out from the bookings when read
  /// (decision 2026-10-21), as property-local dates and times, so it can't go stale when bookings change.
  status            CleanStatus @default(SCHEDULED)
  /// Defaults to Property.defaultCleanerId at creation; an admin can override. Must hold an active CLEANER membership
  /// on the property. Required to start. Frozen once COMPLETE, because it identifies who is owed the pay.
  assignedCleanerId String?     @db.Uuid
  startedAt         DateTime?   @db.Timestamptz
  startedById       String?     @db.Uuid
  completedAt       DateTime?   @db.Timestamptz
  completedById     String?     @db.Uuid
  cancelledAt       DateTime?   @db.Timestamptz
  cancelReason      String?
  notes             String?

  /// Amount owed to the assigned cleaner, copied from Property.defaultCleanerPayCents at creation. Admins can change
  /// it until paid. Only COMPLETE cleans are payable.
  cleanerPayCents   Int         @default(0)
  /// The active (non-voided) payment covering this clean. Non-null means paid. Voiding the payment clears it, and
  /// CleanerPaymentLine keeps the history. Added with cleaner pay (Phase 3, part 3).
  cleanerPaymentId  String?     @db.Uuid

  version           Int         @default(0)
  createdAt         DateTime    @default(now()) @db.Timestamptz
  updatedAt         DateTime    @updatedAt @db.Timestamptz

  @@unique([propertyId, id])
  @@index([propertyId, scheduledDate])
  @@index([assignedCleanerId, scheduledDate])
  @@index([assignedCleanerId, cleanerPaymentId])
}

/// One payment to one cleaner (e.g. an e-Transfer) that covers one or more completed cleans. The total is the sum of
/// its lines. Never edited or deleted. A mistake is voided (with a required reason) and re-recorded.
model CleanerPayment {
  id          String    @id @default(uuid(7)) @db.Uuid
  cleanerId   String    @db.Uuid
  paidOn      DateTime  @db.Date
  reference   String?   /// e-Transfer reference.
  note        String?
  createdById String    @db.Uuid
  createdAt   DateTime  @default(now()) @db.Timestamptz
  /// Voiding returns the covered cleans to unpaid. The only change ever allowed on this row, and only once (trigger).
  voidedAt    DateTime? @db.Timestamptz
  voidedById  String?   @db.Uuid
  /// Required when voided (CHECK).
  voidReason  String?
}

/// Which cleans a payment covered and how much was paid for each. A copy taken at payment time, immutable, so a voided
/// payment still shows exactly what it covered.
model CleanerPaymentLine {
  id          String @id @default(uuid(7)) @db.Uuid
  paymentId   String @db.Uuid
  cleanId     String @db.Uuid
  amountCents Int

  @@unique([paymentId, cleanId])
  @@index([cleanId])
}

enum PhotoPhase {
  BEFORE
  AFTER
}

/// Immutable. A bad shot is fixed by adding another photo, never by replacing one.
model CleanPhoto {
  id           String     @id @default(uuid(7)) @db.Uuid
  cleanId      String     @db.Uuid
  /// Denormalised so composite FKs prove the clean and the room share a property.
  propertyId   String     @db.Uuid
  roomId       String     @db.Uuid
  phase        PhotoPhase
  /// Two JPEG renditions made in the browser, as damage photos: the evidence copy and a thumbnail.
  fileId       String     @unique @db.Uuid
  thumbFileId  String     @unique @db.Uuid
  uploadedById String     @db.Uuid
  createdAt    DateTime   @default(now()) @db.Timestamptz
  // FK (propertyId, cleanId) → Clean(propertyId, id); FK (propertyId, roomId) → Room(propertyId, id)
  @@index([cleanId, roomId, phase])
}

// ───────────────────────── Supplies ─────────────────────────  (built early, 2026-10-13)

enum SupplyCategory {
  BATHROOM
  KITCHEN
  LAUNDRY
  CLEANING
  OTHER
}

/// Something kept stocked for guests (toilet paper, coffee pods…). Its level is a health bar from 0 to 100%;
/// at or below thresholdPct it needs restocking.
model SupplyItem {
  id           String         @id @default(uuid(7)) @db.Uuid
  propertyId   String         @db.Uuid
  name         String         /// CHECK supply_item_name_tidy: trimmed, 1–60 characters
  category     SupplyCategory @default(OTHER)
  thresholdPct Int            @default(25) /// CHECK supply_item_threshold_range: 5–95
  position     Int            @default(0)
  archivedAt   DateTime?      @db.Timestamptz
  createdAt    DateTime       @default(now()) @db.Timestamptz
  // + unique index supply_item_name_unique (propertyId, lower(name)) WHERE archivedAt IS NULL (raw SQL)

  @@index([propertyId, position])
}

/// Append-only (trigger). The current level is the latest row, so history is kept. Screens offer Full, ¾, ½, ¼ and
/// Empty; state is derived: no reading UNKNOWN, 0 OUT, ≤ threshold LOW, else OK.
model SupplyStatus {
  id           String   @id @default(uuid(7)) @db.Uuid
  supplyItemId String   @db.Uuid
  levelPct     Int      /// CHECK supply_status_level_range: 0–100
  note         String?
  reportedById String   @db.Uuid
  reportedAt   DateTime @default(now()) @db.Timestamptz

  @@index([supplyItemId, reportedAt(sort: Desc)])
}

// ───────────────────────── Notifications ─────────────────────────  (Phase 3)

enum NotificationKind {
  SUPPLY_LOW
  SUPPLY_OUT
}

/// In-app notification for one user. Created in the same transaction as the event that causes it, when the person
/// has in-app on for its category. Email, when they have email on, is sent after commit and recorded in emailSentAt.
model Notification {
  id          String           @id @default(uuid(7)) @db.Uuid
  userId      String           @db.Uuid
  kind        NotificationKind
  propertyId  String           @db.Uuid
  /// What it is about, for linking from the UI (e.g. SupplyItem + id).
  entityType  String
  entityId    String           @db.Uuid
  /// The SupplyStatus reading that triggered it.
  sourceId    String           @db.Uuid
  title       String
  body        String?
  readAt      DateTime?        @db.Timestamptz
  /// Null if no email was due, or if sending failed (retried by a job).
  emailSentAt DateTime?        @db.Timestamptz
  createdAt   DateTime         @default(now()) @db.Timestamptz

  /// One notification per user per triggering reading, so retries can't duplicate.
  @@unique([userId, sourceId])
  @@index([userId, readAt, createdAt])
}

// ───────────────────────── Damage ─────────────────────────  (built early, 2026-10-14)

enum DamageSeverity {
  MINOR
  MODERATE
  SEVERE
}

/// Forward only (trigger): a report never goes back a step.
enum DamageStatus {
  DRAFT         /// Visible to its reporter and to admins only.
  SUBMITTED     /// Sent: what, where, when and which stay are locked from here on; photos can still be added.
  ACKNOWLEDGED
  CLAIM_FILED   /// Claim lodged with the channel (AirCover has a 14-day window after checkout).
  RESOLVED
}

model DamageReport {
  id                 String         @id @default(uuid(7)) @db.Uuid
  propertyId         String         @db.Uuid
  bookingId          String?        @db.Uuid /// The stay believed responsible; same property (composite FK).
  roomId             String?        @db.Uuid /// Same property (composite FK).
  reportedById       String         @db.Uuid
  title              String         /// Tidy, 1–120 (CHECK).
  description        String         /// 1–4000 (CHECK).
  severity           DamageSeverity
  status             DamageStatus   @default(DRAFT)
  discoveredOn       DateTime       @db.Date /// Property-local; not in the future.
  estimatedCostCents Int?           /// ≥ 0 (CHECK).
  claimReference     String?        /// The channel's claim or case number.
  resolutionNote     String?
  submittedAt        DateTime?      @db.Timestamptz /// Set exactly when status ≠ DRAFT (CHECK).
  acknowledgedAt     DateTime?      @db.Timestamptz
  claimFiledAt       DateTime?      @db.Timestamptz
  resolvedAt         DateTime?      @db.Timestamptz /// Set exactly when RESOLVED (CHECK).
  discardedAt        DateTime?      @db.Timestamptz /// Set when a report is deleted in the app; only a DRAFT or a RESOLVED one (CHECK), and for good (guard).
  createdAt          DateTime       @default(now()) @db.Timestamptz
  updatedAt          DateTime       @updatedAt @db.Timestamptz
  // + damage_report_guard: never deleted; property and reporter fixed; details locked once sent; status forward only;
  //   once discarded, stays discarded

  @@index([propertyId, status])
  @@index([status, submittedAt])
}

/// Immutable (trigger). Photos can be added after submission but never changed or removed. Two JPEG renditions made
/// in the browser: the evidence copy (long edge ≤ 2400px, ≤ 10 MB) and a thumbnail.
model DamagePhoto {
  id             String   @id @default(uuid(7)) @db.Uuid
  damageReportId String   @db.Uuid
  fileId         String   @unique @db.Uuid
  thumbFileId    String   @unique @db.Uuid
  uploadedById   String   @db.Uuid
  createdAt      DateTime @default(now()) @db.Timestamptz
}

// ───────────────────────── Audit & infrastructure ─────────────────────────  (Phase 1)

enum ActorType {
  USER
  SYSTEM   /// Jobs (iCal sync, file purge) and the bootstrap CLI.
}

/// Append-only. Written in the same transaction as the change.
model AuditLog {
  id         String    @id @default(uuid(7)) @db.Uuid
  actorType  ActorType
  actorId    String?   @db.Uuid
  /// Dotted verb, e.g. "booking.update", "statement.finalize", "clean.pay".
  action     String
  entityType String
  entityId   String    @db.Uuid
  /// Denormalised so "everything on property X" is one indexed query.
  propertyId String?   @db.Uuid
  /// Changed fields only.
  before     Json?
  after      Json?
  requestId  String?
  ipAddress  String?
  createdAt  DateTime  @default(now()) @db.Timestamptz

  @@index([entityType, entityId])
  @@index([propertyId, createdAt])
  @@index([actorId, createdAt])
}

/// Makes POST retries safe for clients on flaky connections. The same key replays the stored response.
model IdempotencyKey {
  userId         String   @db.Uuid
  key            String
  /// Hash of method + path + body. Reusing a key with a different request returns 422.
  requestHash    String
  responseStatus Int
  responseBody   Json
  createdAt      DateTime @default(now()) @db.Timestamptz

  @@id([userId, key])
  @@index([createdAt]) /// Purged after 24h.
}
```

(Relations are omitted above for readability. In `schema.prisma` every `…Id`
column gets a real `@relation` with `onDelete: Restrict`.)

### Constraints added as raw SQL

| Table                                                                                               | Constraint                                                                                                                                                                                                                                                                                | Why                                                                                        |
| --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `Membership`                                                                                        | partial unique `(userId, propertyId, role) WHERE revokedAt IS NULL`                                                                                                                                                                                                                       | No duplicate active grants, while keeping revoked history.                                 |
| `PropertyPlan`                                                                                      | `CHECK (EXTRACT(day FROM effectiveFrom) = 1)` (same for `effectiveTo`); `EXCLUDE USING gist` on `daterange(effectiveFrom, effectiveTo)` per property                                                                                                                                      | One rate per statement month, and no overlapping plans.                                    |
| `Plan`                                                                                              | `CHECK (managementFeeBps BETWEEN 0 AND 10000)`; trigger blocks `managementFeeBps` updates once referenced                                                                                                                                                                                 | Reproducible statements.                                                                   |
| `Booking`                                                                                           | `CHECK (checkOutDate > checkInDate)`; `CHECK (guestCleaningFeeCents <= payoutCents)`; `CHECK (money >= 0)`; exclusion constraint below                                                                                                                                                    | Rejects impossible stays and typos.                                                        |
| `Expense`                                                                                           | `CHECK (amountCents >= 0)`                                                                                                                                                                                                                                                                | Negative corrections are adjustments, not negative expenses.                               |
| `OwnerStatement`                                                                                    | `CHECK (EXTRACT(day FROM periodMonth) = 1)`; the copy is present exactly when not DRAFT, release fields (and the PDF) exactly when RELEASED; no RELEASED with `netCents < 0`; trigger: status forward only, copy fixed once finalized, nothing changes once released, only drafts deleted | Month key; issued documents can't change.                                                  |
| `StatementAdjustment`                                                                               | `CHECK` reason 1–500 characters, amount ≠ 0, void reason when voided, not correcting its own statement; trigger: insert or void only while the statement is a DRAFT (`FOR SHARE` on it), never deleted                                                                                    | Adjustments freeze with their statement.                                                   |
| `Booking`, `Expense` (owner-borne)                                                                  | triggers `booking_period_guard` / `expense_period_guard`: refuse inserts, deletes and changes to fields that feed a statement in a month whose statement is FINALIZED or RELEASED                                                                                                         | The period lock's backstop (the services answer 409 `PERIOD_LOCKED` first).                |
| `CleanPhoto`, `DamagePhoto`, `AuditLog`, `SupplyStatus`, `OwnerStatementLine`, `CleanerPaymentLine` | `BEFORE UPDATE OR DELETE` trigger raising an exception (lines are also only inserted while finalizing a draft)                                                                                                                                                                            | Evidence, audit and issued documents stay immutable even against buggy code or manual SQL. |
| `StoredFile`                                                                                        | trigger: `sha256`, `sizeBytes`, `r2Key` and `uploadedById` immutable; `status` only goes `PENDING → VERIFIED`                                                                                                                                                                             | Evidence integrity.                                                                        |
| `CleanerPayment`                                                                                    | trigger: only `voidedAt`, `voidedById` and `voidReason` may change, only from null, and never DELETE; `CHECK (voidedAt IS NULL OR length(trim(coalesce(voidReason, ''))) > 0)`                                                                                                            | Payments are voided, never edited or removed.                                              |
| `Expense`                                                                                           | `CHECK ((source = 'OWNER_STAY_CLEAN') = (cleanId IS NOT NULL))`                                                                                                                                                                                                                           | System cleaning charges always point at their clean, and nothing else does.                |

### Booking overlap rules

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE "Booking" ADD CONSTRAINT booking_no_overlap
  EXCLUDE USING gist (
    "propertyId" WITH =,
    daterange("checkInDate", "checkOutDate", '[)') WITH &&
  ) WHERE (status = 'CONFIRMED');
```

1. **Same-day turnover is allowed.** `'[)'` is half-open: a stay
   `[Mar 1, Mar 4)` occupies the nights of the 1st, 2nd and 3rd, so a stay
   starting Mar 4 doesn't overlap.
2. **Cancelled bookings are ignored**, through the partial `WHERE (status =
'CONFIRMED')`. Cancelling a booking frees its dates. Re-confirming one goes
   through the constraint again.
3. **All kinds participate.** A GUEST stay can't overlap an OWNER_STAY or a
   BLOCK on the same property.
4. **Manual entry:** a violation (SQLSTATE `23P01`) is mapped to
   `409 BOOKING_OVERLAP` with the clashing booking id.
5. **iCal sync never relies on the constraint.** Events are written to
   `IcalImport` first. The sync then, per event, in one transaction:
   - same `uid` already linked → update dates if changed (if that would
     overlap, or if the booking is locked by a finalized statement →
     `CONFLICT`);
   - no link, but an existing CONFIRMED booking overlaps → `CONFLICT`
     (`POSSIBLE_DUPLICATE` when the dates match exactly, typically the same
     stay entered manually first, otherwise `OVERLAP`);
   - otherwise → insert Booking (`source = ICAL`, null money) → `APPLIED`;
   - an applied UID that disappears from the feed → cancel the booking, unless
     it is locked → `CONFLICT`.

   The admin resolves each conflict with **LINK** (attach the UID to the
   existing booking), **REPLACE** (cancel the existing booking and apply
   the import) or **IGNORE**. As a backstop, a `23P01` hit during sync is
   caught and turned into `CONFLICT` rather than failing the run.

   Tests for all of the above ship with the Booking migration (Phase 2) and
   the sync (Phase 6). The SQL itself gets a test in Phase 2: same-day
   turnover inserts, a one-night overlap is rejected, and a cancelled
   overlap is accepted.

### Not modelled (deliberately)

- **Organization / multi-tenancy** [A1].
- **Owner-owes-TruHost balances**: see §10 "Later".
- **Notifications other than supply alerts**: after Phase 4.

---

## 4. Computed metrics and statements

All in `apps/api/src/reporting/` as pure functions with table-driven tests
(exact cents).

**Per booking:**
`ownerGross = payoutCents − guestCleaningFeeCents` (GUEST bookings only. A
null in either field makes the booking _incomplete_). Owners absorb Airbnb's
fee on the cleaning fee: the full cleaning fee is subtracted.

**Cancelled bookings that still pay out** count as revenue: all of their
`ownerGross` goes to the **check-in month**, with **zero nights booked**.
They are not split per night and don't affect avg. nightly earnings'
denominator.

**Allocation to months (Q7: split per night):** a booking's `ownerGross` is
split across its nights. Each night gets `floor(ownerGross / nights)`, and
the remainder cents go one each to the earliest nights, so the parts always
sum exactly to the whole. A month's share is the sum of its nights. The
cleaning fee (TruHost revenue) is attributed to the checkout date.

For a property and month `M` (property-local):

| Metric                    | Definition                                                                                                                                                                                                                              |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Nights booked**         | Nights `d ∈ M` covered by a CONFIRMED GUEST booking. Owner stays and blocks are reported separately.                                                                                                                                    |
| **Gross revenue**         | Σ allocated `ownerGross` for nights in `M`.                                                                                                                                                                                             |
| **TruPlan fee**           | `roundHalfUp(gross × managementFeeBps / 10000)`, **rounded once on the month total** with the plan in force on the 1st of `M`.                                                                                                          |
| **Owner expenses**        | Σ `amountCents` of non-voided `bearer = OWNER` expenses with `incurredOn` (purchase date) `∈ M`, plus owner-stay cleaning (below). Statements show the two separately.                                                                  |
| **Owner-stay cleaning**   | The property's `standardCleaningFeeCents` for each CONFIRMED OWNER_STAY checking out in `M` (decision A16). Computed from the bookings until Phase 3 creates the charge from the completed clean.                                       |
| **Adjustments**           | Σ unvoided adjustments on this statement. Flat: no fee effect (decision 2026-10-15).                                                                                                                                                    |
| **Net revenue**           | Gross − fee − owner expenses − owner-stay cleaning ± adjustments.                                                                                                                                                                       |
| **Avg. nightly earnings** | Gross from _complete_ confirmed stays in `M` ÷ _their_ nights in `M`, to the nearest cent. Labelled "Avg. nightly earnings", never "ADR": it is net of Airbnb's fee and the cleaning fee, so it is lower than the listed nightly price. |
| **Occupancy**             | Nights booked ÷ (days in `M` − owner-stay nights − block nights).                                                                                                                                                                       |

Reports are per calendar month (`?month=YYYY-MM`), the unit statements use, so a report and its statement always
agree. A multi-month view is the sum of its months. Implemented in `apps/api/src/reporting/monthly.ts` with
table-driven tests.

Refinements made while building (2026-10-06):

- **Avg. nightly earnings** divides gross from _complete_ confirmed stays by _their_ nights, so a stay still
  waiting on its payout doesn't drag the average down. Incomplete stays still count toward nights booked and
  occupancy, and are reported as `incompleteBookings`.
- **Occupancy** is returned in basis points (`occupancyBps`), rounded half up. It is null when the whole month
  was owner stays or blocks.
- **Cleaning fees collected** (TruHost revenue) count guest stays by checkout date, using the amounts as
  entered, including cancelled stays. They're admin-only in the API.

**Statement lifecycle** (built 2026-10-15; `reporting/statement.ts` is the one calculation behind the draft, the
stored copy, the PDF and every figure the web shows, and it builds on `computeMonth`, so a statement always agrees
with the dashboard):

- **DRAFT**: created on demand per property and month (`POST /properties/:id/statements`, idempotent) or for every
  active property at once (`POST /statements/generate`). Not for a month that hasn't started, nor before a month
  that is already finalized (A14). Every read recomputes lines live. Blockers (422 on finalize): the month isn't
  over (property-local), an earlier month's statement is still a draft, no plan is in force, an owner-borne expense
  has no receipt. **Stays without their payout** (or cleaning fee) entered are not a blocker: finalize answers 409
  `PAYOUTS_PENDING` unless the admin confirms (`confirmPendingPayouts`), and they are copied at $0 with
  `payoutPending` (a payout that arrives later is an adjustment).
- **Finalize** (admin) runs in one transaction: it locks the property row (`FOR NO KEY UPDATE`) and the statement
  row (`FOR UPDATE`), recomputes and re-checks, copies the lines into `OwnerStatementLine` and the totals,
  `managementFeeBps`, plan name and `calcVersion` onto the statement, and writes the audit log (including any
  stays it confirmed at $0).
- **Lock**: from then on, creating, cancelling, deleting or changing a field that feeds the statement (dates, kind,
  status, channel, payout, cleaning fee; for expenses amount, bearer, category, date, void) of a Booking with a
  night in a finalized month (through check-out for an owner stay), or of an owner-borne Expense dated in one,
  returns `409 PERIOD_LOCKED`, whose message points to an adjustment on the next month's statement. Guest name,
  guest count, notes, confirmation code and expense descriptions stay editable. The check runs in the service
  inside the mutation's transaction with `FOR SHARE` on the property row (finalize's lock waits for it, or it
  waits for finalize), and triggers back it up. Plan assignment and plan correction are refused for finalized
  months. Corrections become a `StatementAdjustment` on a later draft, optionally linked to the statement it
  corrects ("Add a correction next month" starts that draft and opens the form).
- **Release** (admin): FINALIZED → RELEASED with `releasedOn` (after the month ended, not in the future) and an
  optional `paymentReference`. The PDF is rendered at that moment from the stored copy (PDFKit, no headless
  browser), stored in R2 as a STATEMENT_PDF file with its SHA-256, and linked. Audited. Refused when
  `netCents < 0` until the owner-owes flow exists (§10 "Later"). With `STATEMENT_EMAILS_ENABLED` (on) each active
  owner whose "Monthly statement ready" email setting is on gets the net and a link to
  `${WEB_URL}/owner/statements/:id`.
- **Preview**: `GET /statements/:id/preview` renders the PDF as it would print now (DRAFT or FINALIZED), marked as
  a preview.
- **Owners** see RELEASED statements only, and their PDFs, through the owner portal's API (§6 "Owner portal"),
  plus a live "this month so far" estimate from the same functions.

**Owner-stay cleaning charge:** when a turnover clean for an OWNER_STAY
booking reaches COMPLETE, the same transaction creates an Expense: `source =
OWNER_STAY_CLEAN`, `bearer = OWNER`, `category = CLEANING`, `cleanId` set,
`incurredOn` = the clean's scheduled date, and `amountCents` = the property's
`standardCleaningFeeCents` at that moment. If that month is already finalized,
the charge becomes an adjustment on the next statement instead. (Until Phase 3, statements compute this charge
from the OWNER_STAY bookings themselves: see "Owner-stay cleaning" above. Phase 3 switches it to the expense and
must not charge twice.)

**TruHost revenue report (admin):** guest cleaning fees (by checkout date) +
owner-stay cleaning charges + TruPlan fees − cleaner pay (completed cleans by
completion date, excluding voided payments) − TRUHOST-borne expenses.

---

## 5. Cross-cutting API design

- **Base path** `/v1`. JSON. OpenAPI generated from the zod schemas in
  `@truhost/shared` (via `z.toJSONSchema` and `@nestjs/swagger`), served at
  `/v1/docs` outside production. Web (and later mobile) use
  `packages/api-client` (`openapi-fetch` + `openapi-typescript`).
- **Errors**: RFC 9457 `application/problem+json` with a stable `code`
  (`CLEAN_MISSING_PHOTOS`, `PERIOD_LOCKED`, `BOOKING_OVERLAP`, ...).
- **Pagination**: cursor-based (`?cursor=&limit=`, max 100).
- **CORS**: allow-list from `CORS_ORIGINS` (the Cloudflare Pages domain and
  `http://localhost:3001`). There are no cookies: auth is a bearer token, so
  no CSRF surface.
- **Authentication**: the SPA gets a Clerk session token with
  `useAuth().getToken()` and sends `Authorization: Bearer <jwt>` on every
  call. The API verifies it with `@clerk/backend` `verifyToken` (JWKS,
  networkless with `CLERK_JWT_KEY`, which every environment sets; checks
  `azp` against `CORS_ORIGINS`). If the identity provider can't answer
  (unreachable, down or misconfigured: no key, Clerk's keys or user lookup
  failing), the API returns 503 `AUTH_UNAVAILABLE`, never 401, so clients
  offer "try again" instead of signing the person out. Then:
  - **Known `clerkUserId`** → load the User. DEACTIVATED returns 401.
  - **Unknown `clerkUserId`** → first sign-in. Fetch the Clerk user, take its
    _verified_ primary email, find a User in status INVITED with that email,
    link `clerkUserId`, set ACTIVE, and mark the invite ACCEPTED. No match
    returns 403 `NOT_INVITED`. This runs on the `auth` rate-limit tier.
  - This avoids depending on a public webhook URL, so it works locally. A
    Clerk webhook (`user.deleted` → deactivate) can come later.
  - Clerk runs in Restricted sign-up mode, so only invited emails can create
    accounts.
- **Invite emails are sent by us through Resend, not by Clerk.** `POST
/invites` creates the Clerk invitation with `notify: false` (Clerk sends
  nothing but returns a sign-up ticket URL). It then sends our own email
  through Resend containing that URL, and stores the Resend message id. Resend
  replaces the provider invitation and emails the new URL. Email lives behind
  an `EmailSender` interface (fake in tests) so templates and provider stay in
  one place.
- **Authorization**: `AccessService` (`src/access/`) owns one policy table,
  `(role, resource, action) → scope`. Services call
  `access.assert(actor, action, { propertyId })` for one target, and
  `access.propertyScope(actor, action)` to get a Prisma `where` fragment for
  lists. Admin access is a superset, and an admin with an OWNER membership
  gets nothing extra from it. Out-of-scope access returns **404**.
- **Authz test matrix**: `test/authz/` seeds two properties, each with an
  owner and a cleaner, plus an admin who also owns property A. Every route
  is called as every role against both properties. A meta-test enumerates
  the router and fails if any route lacks an entry.
- **Idempotency**: `Idempotency-Key` is accepted on all POSTs and required on
  cleaner-facing POSTs.
- **Concurrency**: `version` on mutable money rows and cleans. A mismatch
  returns 409.
- **Rate limiting** (`@nestjs/throttler`, keyed by user id, or by IP when
  unauthenticated). Storage is in-memory while there is one Railway replica,
  and Redis once it scales out.

  | Tier      | Limit           | Applies to                                      |
  | --------- | --------------- | ----------------------------------------------- |
  | `default` | 120 / min       | All authenticated routes                        |
  | `write`   | 30 / min        | Mutating routes                                 |
  | `upload`  | 60 / 10 min     | `POST /uploads`                                 |
  | `auth`    | 10 / min per IP | First-sign-in linking, `/invites*`, `PATCH /me` |
  | `public`  | 30 / min per IP | `/health`                                       |

- **Uploads**: the client declares `{purpose, propertyId, contentType,
sizeBytes, sha256}` and gets back a 10-minute presigned PUT URL that signs
  type, length and `x-amz-checksum-sha256`. After uploading, the client calls
  the domain attach route. The API `HEAD`s the object, marks the file
  VERIFIED and creates the immutable row in one transaction. Viewing goes
  through `GET /files/:id/url` (5-minute signed GET, authorised via the
  attached row).
- **Property photos** are resized and re-encoded as JPEG in the browser
  before upload (large ≤ 1600px, card ≤ 640px), so lists download only small
  images. Responses that include a property carry its photo links inline
  (`coverPhoto: { url, thumbUrl, expiresAt }`), so a page of many properties
  needs no extra request per photo. These links are signed per 4-minute
  window and live 5 minutes from the window's start: everyone gets the
  identical URL within a window, R2 serves it with
  `Cache-Control: private, max-age=240, immutable`, and the browser reuses
  the downloaded image. The bucket stays private. A link that has expired
  by the time an image loads makes the web app refetch once for fresh links.
- **Audit**: `AuditService.record(tx, …)` requires the transaction client.
  Every admin mutation of money (bookings, expenses, plans, statements,
  adjustments, cleaner pay), documents (receipts), access (memberships,
  users, invites) and damage status is recorded.
- **Settings**: env-driven (`TAX_FIELDS_ENABLED`), exposed read-only at
  `GET /config` so the UI can hide fields.
- **URLs and email are environment variables** (domains aren't chosen yet).
  Placeholders until then:

  | Variable                   | Where | Placeholder                                                                              |
  | -------------------------- | ----- | ---------------------------------------------------------------------------------------- |
  | `WEB_URL`                  | api   | `https://app.truhost.example` (used to build invite redirect links)                      |
  | `CORS_ORIGINS`             | api   | `https://app.truhost.example`                                                            |
  | `RESEND_API_KEY`           | api   | empty (emails are logged, not sent, when unset outside production)                       |
  | `EMAIL_FROM`               | api   | `TruHost <no-reply@truhost.example>`                                                     |
  | `STATEMENT_EMAILS_ENABLED` | api   | `true` (release emails to owners, linking to `/owner/statements/:id`)                    |
  | `CONTACT_EMAIL`            | api   | `hello@truhost.example` ("Message TruHost" in the owner portal; served by `GET /config`) |
  | `VITE_API_URL`             | web   | `https://api.truhost.example`                                                            |

  `INVITE_REDIRECT_URL` (Phase 1) has been replaced by `${WEB_URL}/sign-up`. Without `RESEND_API_KEY` outside
  production, emails (including the sign-up link) are written to the API log instead.

- **Hosting**: API on Railway (US West). Neon Postgres in the same region
  (AWS us-west-2). Web on Cloudflare Pages (static, SPA fallback). R2
  bucket for files. US data storage is disclosed in the privacy policy.

---

## 6. REST API surface

Roles: **A** = admin, **O** = owner (own properties), **C** = cleaner
(assigned properties). All paths are under `/v1`. _Phase_ in brackets.

### Health & config

| Method | Path      | Roles  | Notes                                   |
| ------ | --------- | ------ | --------------------------------------- |
| GET    | `/health` | public | Already built. [0]                      |
| GET    | `/config` | A O C  | Feature flags (`taxFieldsEnabled`). [1] |

### Me

| Method | Path                        | Roles | Notes                                                                                                     |
| ------ | --------------------------- | ----- | --------------------------------------------------------------------------------------------------------- |
| GET    | `/me`                       | A O C | Profile, staffRole, active memberships with property names. Drives navigation. [1]                        |
| PATCH  | `/me`                       | A O C | Name, phone, guide character (`SAGE`, `JUNIPER`, `PIP`), `weekStartsOn` (0/1) and `motion`. [1]           |
| PUT    | `/me/avatar`                | A O C | `{ fileId }`: own VERIFIED AVATAR upload becomes the photo; the previous one is deleted (row and object). |
| DELETE | `/me/avatar`                | A O C | Removes the photo (row and object). `GET /me` returns `avatar: { url, expiresAt }` or null.               |
| GET    | `/me/notification-settings` | A O C | The categories for the caller's roles, with their choices or the defaults.                                |
| PUT    | `/me/notification-settings` | A O C | `{ items[] }`. 422 `NOT_YOUR_NOTIFICATION` / `CHANNEL_NOT_AVAILABLE`. Own settings only.                  |
| GET    | `/me/earnings`              | C     | Completed cleans with pay and paid/unpaid status (voided payments show as unpaid), plus totals. [3]       |
| GET    | `/me/notifications`         | A O C | `?unread=true`. Own notifications only.                                                                   |
| POST   | `/me/notifications/read`    | A O C | `{ ids[] }` or `{ all: true }`. Marks own notifications read.                                             |

### Users & invites

| Method | Path                    | Roles | Notes                                                                                                                                                                                                    |
| ------ | ----------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/users`                | A     | [1]                                                                                                                                                                                                      |
| GET    | `/users/:id`            | A     | [1]                                                                                                                                                                                                      |
| PATCH  | `/users/:id`            | A     | Name, phone, staffRole. Audited. [1]                                                                                                                                                                     |
| POST   | `/users/:id/deactivate` | A     | Not self. Audited. Revokes Clerk sessions. [1]                                                                                                                                                           |
| POST   | `/invites`              | A     | `{ email, firstName, lastName, staffRole?, memberships[] }`. Creates the INVITED User, memberships and a Clerk invitation (`notify: false`), then emails its link via Resend. Audited. [1, Resend in 2a] |
| GET    | `/invites`              | A     | [1]                                                                                                                                                                                                      |
| POST   | `/invites/:id/resend`   | A     | Replaces the Clerk invitation and re-sends our email. [1]                                                                                                                                                |
| POST   | `/invites/:id/revoke`   | A     | Audited. [1]                                                                                                                                                                                             |

### Properties, memberships, rooms

| Method | Path                          | Roles | Notes                                                                                                                                                                  |
| ------ | ----------------------------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/properties`                 | A O C | Scoped. Field set depends on role. [1]                                                                                                                                 |
| POST   | `/properties`                 | A     | Audited. [1] `ownedByMe: true` also makes the admin its owner, in the same transaction (adding their own property from My properties).                                 |
| GET    | `/properties/:id`             | A O C | `defaultCleanerId`, `defaultCleanerPayCents` and `standardCleaningFeeCents` for A only. `ownerName` for A and O only. [1]                                              |
| PATCH  | `/properties/:id`             | A     | Audited. `defaultCleanerId` must hold an active CLEANER membership on the property (422 otherwise). [1, fields in 2a]                                                  |
| POST   | `/properties/:id/archive`     | A     | Audited. [1]                                                                                                                                                           |
| GET    | `/properties/:id/deletion`    | A     | `{ allowed, bookings, expenses, receipts }`: whether the property can be deleted, and what's in the way.                                                               |
| DELETE | `/properties/:id`             | A     | Only with no bookings, expenses or receipts (any status), else 409 `PROPERTY_HAS_RECORDS`. Removes rooms, memberships, plan history, photos and stored files; audited. |
| PUT    | `/properties/:id/cover-photo` | A     | `{ fileId, thumbFileId }`: two PROPERTY_PHOTO uploads, verified and made the cover in one transaction. Audited. [2a]                                                   |
| DELETE | `/properties/:id/cover-photo` | A     | Clears the cover; the photo stays as history. Audited. [2a]                                                                                                            |
| GET    | `/properties/:id/memberships` | A     | [1]                                                                                                                                                                    |
| POST   | `/properties/:id/memberships` | A     | `{ userId, role }`. Audited. [1]                                                                                                                                       |
| POST   | `/memberships/:id/revoke`     | A     | Audited. [1]                                                                                                                                                           |
| GET    | `/properties/:id/rooms`       | A O C | Active rooms in walkthrough order, each with its `displayName`. [1]                                                                                                    |
| POST   | `/properties/:id/rooms`       | A     | `{ type, label? }`, added last. 409 `ROOM_NAME_TAKEN`; OTHER needs a label. [1]                                                                                        |
| POST   | `/properties/:id/rooms/bulk`  | A     | Quick setup: `{ rooms: [{ type, label? }] }`, added last in order; all or nothing. At most 100 active rooms.                                                           |
| PATCH  | `/rooms/:id`                  | A     | `{ type?, label? }`. 409 `ROOM_NAME_TAKEN`, 422 `ROOM_LABEL_REQUIRED`. [1]                                                                                             |
| POST   | `/rooms/:id/archive`          | A     | "Delete" in the UI: leaves the walkthrough; photos stay. [1]                                                                                                           |
| PUT    | `/properties/:id/rooms/order` | A     | [1]                                                                                                                                                                    |

### Plans

| Method | Path                           | Roles | Notes                                                                                                                                                                                                                                                    |
| ------ | ------------------------------ | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/plans`                       | A     | Each plan with `inUse` (ever assigned, so the rate is locked) and `properties`: the properties on it now (open plan period; archived properties left out), `{ id, name }` by name. [1]                                                                   |
| POST   | `/plans`                       | A     | Audited. [1]                                                                                                                                                                                                                                             |
| PATCH  | `/plans/:id`                   | A     | Name and description. Rate only if unused. Audited. [1]                                                                                                                                                                                                  |
| POST   | `/plans/:id/archive`           | A     | Turns the plan off: it can’t be assigned; properties on it stay on it. Idempotent. The Own property plan is refused (422 `PLAN_RESERVED`). Audited (`plan.archive`).                                                                                     |
| POST   | `/plans/:id/unarchive`         | A     | Turns the plan back on, so it can be assigned again. Idempotent. Audited (`plan.unarchive`).                                                                                                                                                             |
| DELETE | `/plans/:id`                   | A     | Only a plan no property was ever on, else 409 `PLAN_IN_USE` (turn it off instead). The Own property plan is refused (422 `PLAN_RESERVED`). Audited (`plan.delete`).                                                                                      |
| GET    | `/properties/:id/plan`         | A O   | Current plan plus history. [1]                                                                                                                                                                                                                           |
| POST   | `/properties/:id/plan`         | A     | `{ planId, effectiveFrom }` (1st of a month). Audited. [1]                                                                                                                                                                                               |
| POST   | `/properties/:id/plan/correct` | A     | `{ planId }`: corrects every month so far (each plan period switches plan, dates kept); with no periods, starts one in the month the property was added. Audited (`propertyPlan.correct`). Phase 2b must refuse months covered by a FINALIZED statement. |

### Bookings & calendar [2]

| Method | Path                       | Roles | Notes                                                     |
| ------ | -------------------------- | ----- | --------------------------------------------------------- |
| GET    | `/bookings`                | A     | Cross-property, filters.                                  |
| GET    | `/properties/:id/bookings` | A O   | O: no guest PII, and money shown as ownerGross only.      |
| GET    | `/bookings/:id`            | A O   | Same redaction.                                           |
| POST   | `/properties/:id/bookings` | A     | MANUAL. 409 `BOOKING_OVERLAP` / `PERIOD_LOCKED`. Audited. |
| PATCH  | `/bookings/:id`            | A     | Requires `version`. Audited.                              |
| POST   | `/bookings/:id/cancel`     | A     | Audited.                                                  |
| GET    | `/properties/:id/calendar` | A O   | Bookings, blocks and cleans, minimal fields.              |

### Expenses & receipts [2]

| Method | Path                       | Roles | Notes                                                                                                                             |
| ------ | -------------------------- | ----- | --------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/expenses`                | A     | Cross-property.                                                                                                                   |
| GET    | `/properties/:id/expenses` | A O   | O: `bearer = OWNER` only.                                                                                                         |
| POST   | `/properties/:id/expenses` | A     | Audited.                                                                                                                          |
| PATCH  | `/expenses/:id`            | A     | Requires `version`. Audited.                                                                                                      |
| POST   | `/expenses/:id/void`       | A     | `{ reason }` (required). Applies to system-created owner-stay cleaning charges too, which is the only way to remove one. Audited. |
| GET    | `/properties/:id/receipts` | A O   | O: receipts on OWNER-borne expenses.                                                                                              |
| POST   | `/properties/:id/receipts` | A     | `{ fileId, expenseId?, receiptDate, description? }`. Audited.                                                                     |
| POST   | `/receipts/:id/void`       | A     | Audited.                                                                                                                          |

### Files [2]

| Method | Path             | Roles | Notes                                                                                                                                      |
| ------ | ---------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| POST   | `/uploads`       | A O C | Presigned PUT. PROPERTY_PHOTO: A only. DAMAGE_PHOTO: A, C (own properties). C: clean photos later. AVATAR: anyone, no property.            |
| GET    | `/files/:id/url` | A O C | Signed GET (5 min), authorised via the attached row (property photos: anyone who can read the property; avatars: the uploader and admins). |

### Statements, adjustments, reports [2b]

| Method | Path                              | Roles | Notes                                                                                                                                                                                                                                             |
| ------ | --------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/statements`                     | A     | `?month=YYYY-MM`. Every property's statement for the month (Not started / Draft / Finalized / Released), net (live or stored), blocker and pending-payout counts, totals.                                                                         |
| POST   | `/statements/generate`            | A     | `{ month }`. Starts a draft for every active property without one. Audited per draft.                                                                                                                                                             |
| GET    | `/properties/:id/statements`      | A     | Owners join in the owner-portal PR (FINALIZED and RELEASED only).                                                                                                                                                                                 |
| POST   | `/properties/:id/statements`      | A     | `{ month }`. Creates the DRAFT (idempotent). Audited.                                                                                                                                                                                             |
| GET    | `/statements/:id`                 | A     | DRAFT: live lines, blockers, pending payouts. Otherwise the stored copy. `can` flags.                                                                                                                                                             |
| GET    | `/statements/:id/preview`         | A     | `application/pdf`, for DRAFT and FINALIZED.                                                                                                                                                                                                       |
| POST   | `/statements/:id/finalize`        | A     | `{ confirmPendingPayouts }`. 422 with blockers; 409 `PAYOUTS_PENDING` without the confirmation. Audited.                                                                                                                                          |
| DELETE | `/statements/:id`                 | A     | A DRAFT with no adjustments only: the month is back to not started. 409 `STATEMENT_NOT_DRAFT` once finalized; 409 `STATEMENT_HAS_ADJUSTMENTS` when it holds any adjustment, voided or not (they are never deleted). Audited (`statement.delete`). |
| POST   | `/statements/:id/release`         | A     | `{ releasedOn, paymentReference }`. Stores the PDF. Audited.                                                                                                                                                                                      |
| POST   | `/statements/:id/adjustments`     | A     | `{ amountCents, reason, correctsStatementId }`. Drafts only. Audited.                                                                                                                                                                             |
| POST   | `/adjustments/:id/void`           | A     | `{ reason }`. Drafts only. Audited.                                                                                                                                                                                                               |
| GET    | `/properties/:id/summary`         | A O   | `?month=YYYY-MM`. Nights, occupancy (bps), stays, gross, plan and fee, owner expenses, net, avg. nightly earnings, incomplete bookings, expenses missing receipts; `cleaningFeesCents` admin-only. [2a]                                           |
| GET    | `/properties/:id/summary/monthly` | A O   | `?year`. Twelve monthly summaries. [2a]                                                                                                                                                                                                           |
| GET    | `/reports/portfolio`              | A     | `?month=YYYY-MM`. Per-property summaries plus totals (fees rounded per property-month, then summed). [2a]                                                                                                                                         |
| GET    | `/reports/truhost`                | A     | TruHost revenue: cleaning fees, plan fees, cleaner pay.                                                                                                                                                                                           |

### Owner portal [2b] (built 2026-10-15)

The owner's own API: every route is scoped to the caller's OWNER memberships (policy `owner:portal`; an admin who
owns a property gets exactly what any owner of it would, and nothing more). `?propertyId` narrows to one owned
property; without it, all of them. Released statements only. No guest details, payouts or cleaning fees (owner gross
only), cleaner pay, TruHost's cleaning-fee revenue, other owners, notes or audit data.

| Method | Path                        | Roles     | Notes                                                                                                                                                                                                                                                                                                    |
| ------ | --------------------------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/owner/properties`         | O (owned) | The properties they own, for the switcher.                                                                                                                                                                                                                                                               |
| GET    | `/owner/home`               | O (owned) | Latest released month (summed over the scope) and its change vs the previous released month; this month so far (estimated by the reporting functions, nights stayed vs to come); year to date from released statements; net by month; next 4 stays; recent owner-paid expenses and released adjustments. |
| GET    | `/owner/month`              | O (owned) | `?month`. One month's earnings: the released statements' figures where released, an estimate from the reporting functions for properties not released yet (`basis` RELEASED / ESTIMATE / MIXED), with the change against the month before and where the month stands (past, current, future).            |
| GET    | `/owner/statements`         | O (owned) | Released statements, newest first.                                                                                                                                                                                                                                                                       |
| GET    | `/owner/statements/:id`     | O (owned) | The stored copy of a released statement (no guest names); expense lines carry their receipts. Anything else is 404.                                                                                                                                                                                      |
| GET    | `/owner/statements/:id/pdf` | O (owned) | A 5-minute signed link to the PDF stored at release.                                                                                                                                                                                                                                                     |
| GET    | `/owner/calendar`           | O (owned) | `?month`. Confirmed stays, owner stays and blocks in the month; guest stays carry their owner gross and this month's per-night share.                                                                                                                                                                    |
| GET    | `/owner/supplies`           | O (owned) | Every active supply at the owned properties with its level (the cleaners' last reading), those to restock (out, running low, low soon) first, counts per property and when it was last checked.                                                                                                          |
| GET    | `/owner/damage`             | O (owned) | Sent damage reports at the owned properties, newest first, shaped as any owner sees them (the stay's dates and channel, no guest name, nothing to act on), even for an admin who owns the property.                                                                                                      |
| GET    | `/owner/damage/:id`         | O (owned) | One sent report with its photos (signed links). Drafts and other owners' reports are 404.                                                                                                                                                                                                                |

### Cleans & cleaner pay [3]

| Method | Path                         | Roles                       | Notes                                                                                                                                                                                                                                                                                                                                                                                |
| ------ | ---------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| GET    | `/cleans`                    | A O C                       | `?propertyId&from&to&status&assignee=me`. O: no pay fields. C: pay only on own cleans.                                                                                                                                                                                                                                                                                               |
| GET    | `/cleans/:id`                | A O C                       | Includes the room checklist.                                                                                                                                                                                                                                                                                                                                                         |
| POST   | `/properties/:id/cleans`     | A                           | ADHOC.                                                                                                                                                                                                                                                                                                                                                                               |
| PATCH  | `/cleans/:id`                | A                           | Override the assigned cleaner, reschedule, notes (SCHEDULED only). `cleanerPayCents` (until paid). Audited.                                                                                                                                                                                                                                                                          |
| POST   | `/cleans/:id/book`           | C (the property's cleaners) | An open clean (no cleaner yet, SCHEDULED, today or later) for oneself. The conditional update gives it to exactly one cleaner: 409 `CLEAN_TAKEN` (or `CLEAN_ALREADY_YOURS`); 422 `CLEAN_PAST` / `CLEAN_ON_TIME_OFF` (their approved time off). Notifies the admins only (`CLEAN_BOOKED`). `GET /cleans?assignee=none` lists open cleans; their pay shows to the property's cleaners. |
| POST   | `/cleans/:id/start`          | A, C (assignee)             | SCHEDULED → IN_PROGRESS. A cleaner may start only on `scheduledDate` in the property's time zone (422 `CLEAN_NOT_TODAY`). Admins may start any time.                                                                                                                                                                                                                                 |
| POST   | `/cleans/:id/photos`         | A, C (assignee)             | IN_PROGRESS only. `{ roomId, phase, fileId, thumbFileId }` (CLEAN_PHOTO uploads). 422 `UNKNOWN_ROOM` / `TOO_MANY_CLEAN_PHOTOS` (12 per room and phase). AFTER photos once the checklist before them is done (422 `CLEAN_CHECKLIST_INCOMPLETE`).                                                                                                                                      |
| GET    | `/cleans/:id/photos`         | A O C                       |                                                                                                                                                                                                                                                                                                                                                                                      |
| POST   | `/cleans/:id/damage-check`   | A, C (assignee)             | `{ found }`: the checklist's damage question, once every room has a BEFORE photo. Yes is done once a damage report sent from the clean (`cleanId`) exists; no after one is sent is 422 `CLEAN_DAMAGE_REPORTED`.                                                                                                                                                                      |
| POST   | `/cleans/:id/stock-count`    | A, C (assignee)             | `{ readings[] }` as `supply-statuses`, but one for every active item (422 `STOCK_COUNT_INCOMPLETE`), recorded with the clean's id (alerts as usual). Once the damage step is done; can be counted again.                                                                                                                                                                             |
| POST   | `/cleans/:id/complete`       | A, C (assignee)             | "Clean finished": every step done. 422 `CLEAN_MISSING_PHOTOS` with the missing rooms and phases; 422 `CLEAN_CHECKLIST_INCOMPLETE` with the step waited on; 422 `CLEAN_NO_ROOMS` when the property has no rooms set up. Notifies admins and owners (`CLEAN_COMPLETED`).                                                                                                               |
| POST   | `/cleans/:id/cancel`         | A                           | Audited.                                                                                                                                                                                                                                                                                                                                                                             |
| GET    | `/cleaner-pay`               | A                           | `?cleanerId&status=unpaid\|paid&from&to`. Totals per cleaner.                                                                                                                                                                                                                                                                                                                        |
| POST   | `/cleaner-payments`          | A                           | `{ cleanerId, cleanIds[], paidOn, reference? }`. All cleans must be COMPLETE, unpaid and assigned to that cleaner. Audited.                                                                                                                                                                                                                                                          |
| GET    | `/cleaner-payments`          | A                           | Includes voided payments, flagged.                                                                                                                                                                                                                                                                                                                                                   |
| POST   | `/cleaner-payments/:id/void` | A                           | `{ reason }` (required). Returns its cleans to unpaid. Never deletes. Audited.                                                                                                                                                                                                                                                                                                       |

### Cleaner time off

| Method | Path                     | Roles       | Notes                                                                                                                                                                                                                       |
| ------ | ------------------------ | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/time-off`              | A, C (self) | `?status&from` (ending on or after). Admins: every cleaner's; a cleaner: their own. Each request lists the cleaner's cleans in its dates (`conflicts`) and `can`.                                                           |
| POST   | `/time-off`              | C           | `{ startDate, endDate, reason, note? }`, inclusive, BC time. 422 `TIME_OFF_IN_PAST` / `TIME_OFF_TOO_LONG` (90 days) / `TIME_OFF_OVERLAPS` (their own pending or approved). Notifies the admins only (`TIME_OFF_REQUESTED`). |
| POST   | `/time-off/:id/cancel`   | C (self)    | While PENDING, or APPROVED until its last day (422 `TIME_OFF_OVER`).                                                                                                                                                        |
| POST   | `/time-off/:id/decision` | A           | `{ status: APPROVED \| DECLINED, note? }`, PENDING only (409 otherwise). Audited.                                                                                                                                           |

### Supplies (built early)

| Method | Path                              | Roles | Notes                                                                                                                  |
| ------ | --------------------------------- | ----- | ---------------------------------------------------------------------------------------------------------------------- |
| GET    | `/properties/:id/supplies`        | A O C | Active items with latest level, `state` (UNKNOWN/OK/LOW/OUT) and when last checked.                                    |
| POST   | `/properties/:id/supplies`        | A     | `{ name, category?, thresholdPct? }`. 409 `SUPPLY_NAME_TAKEN` (per property, ignoring case).                           |
| POST   | `/properties/:id/supplies/bulk`   | A     | `{ items[] }` (setup from the common list). At most 60 active items per property.                                      |
| PATCH  | `/supply-items/:id`               | A     | Name, category, threshold. A new threshold applies to the next reading; it never alerts by itself.                     |
| POST   | `/supply-items/:id/archive`       | A     | Stops tracking; readings are kept.                                                                                     |
| POST   | `/properties/:id/supply-statuses` | A C   | `{ readings: [{ supplyItemId, levelPct, note? }] }`. Append-only. 422 `UNKNOWN_SUPPLY_ITEM` / `DUPLICATE_SUPPLY_ITEM`. |
| GET    | `/supply-items/:id/history`       | A O   | Newest first, with who reported each.                                                                                  |
| GET    | `/supplies/restock`               | A     | `urgency` OUT and LOW (at or below the restock point), then SOON (within 25 points above it); closest first.           |

**Supply alerts.** A reading notifies only when the item **crosses into** LOW
or OUT (OK or never checked → LOW; anything else → OUT). Repeating a level,
or LOW → LOW, sends nothing; restocking and dropping again alerts again.
Readings take the property's row lock, so two people reporting at once can't
both (or neither) alert. Recipients are the active admins and the property's
active owners, each once. Each person's Settings → Notifications "Supplies
running low" switches decide in-app (a `Notification` row, written with the
reading) and email (sent after commit; a failure is logged and never undoes
the reading). Both default to on. Cleaners get no notifications.

**The Supplies page (admin).** Three counts at the top (out, running low, low
soon), then a toggle (All · Out · Running low · Low soon, each with its count)
and **Collapse all / Expand all**. One collapsible card per property, the
property with the most urgent item first. A card's header is its toggle: the
property's photo (ringed in its colour), name, town and last check, and pills
counting what's out, running low and low soon, so a closed card still says
what it holds. Open, the items sit in a panel per area (bathroom, kitchen,
laundry, cleaning, other), the most urgent first, one row each: name and
status with a small round green tick beside them, the level bar and what's left, when
it was checked and its restock point. Every card starts open. The tick marks the
item restocked (full).

### Damage reports (built early)

| Method | Path                                  | Roles                        | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------ | ------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/damage-reports`                     | A                            | Across properties. `?propertyId`, `?status=OPEN\|RESOLVED\|ALL`.                                                                                                                                                                                                                                                                                                                                                                      |
| GET    | `/properties/:id/damage-reports`      | A O C                        | O: no DRAFTs. C: sent reports plus their own drafts.                                                                                                                                                                                                                                                                                                                                                                                  |
| GET    | `/damage-reports/:id`                 | A O C                        | Same rules. Photos as short-lived signed links. Guest names for A and C only (as on bookings). `can` says what's allowed.                                                                                                                                                                                                                                                                                                             |
| POST   | `/properties/:id/damage-reports`      | A C                          | DRAFT. 422 `DAMAGE_DATE_AHEAD` / `UNKNOWN_BOOKING` / `UNKNOWN_ROOM`.                                                                                                                                                                                                                                                                                                                                                                  |
| GET    | `/properties/:id/damage-report-stays` | A C                          | `?on=` Guest stays under way that day or ended up to 30 days before, with guest names, for picking the stay.                                                                                                                                                                                                                                                                                                                          |
| PATCH  | `/damage-reports/:id`                 | A, C (reporter)              | DRAFT only (409 `DAMAGE_REPORT_LOCKED`).                                                                                                                                                                                                                                                                                                                                                                                              |
| DELETE | `/damage-reports/:id`                 | A, C (reporter, unsent only) | An unsent report (its reporter or an admin) or a RESOLVED one (admins). One that is sent but not resolved is kept: 409 `DAMAGE_REPORT_NOT_RESOLVED` for an admin, 409 `DAMAGE_REPORT_SENT` for its reporter. The report leaves every list, the owner portal included, and can no longer be opened; its photos are no longer served to owners and cleaners. The row and photos stay, marked `discardedAt`. Audited (`damage.discard`). |
| POST   | `/damage-reports/:id/photos`          | A, C (reporter)              | `{ fileId, thumbFileId }` (DAMAGE_PHOTO uploads). Append-only; not once RESOLVED. Audited once sent.                                                                                                                                                                                                                                                                                                                                  |
| POST   | `/damage-reports/:id/submit`          | A, C (reporter)              | 422 `DAMAGE_REPORT_NO_PHOTOS`. Notifies admins and owners (not the reporter). Audited.                                                                                                                                                                                                                                                                                                                                                |
| POST   | `/damage-reports/:id/status`          | A                            | `{ status, claimReference?, resolutionNote?, estimatedCostCents? }`. Forward-only (409 `DAMAGE_STATUS_BACKWARDS`). Audited.                                                                                                                                                                                                                                                                                                           |

**Claim deadline.** For an Airbnb stay, a report carries `claimDeadline`: 14 days after the stay's checkout
(AirCover). Screens count down to it until the claim is filed.

**Alerts.** Sending a report notifies the active admins and the property's active owners (not whoever sent it),
in-app and by email per their Settings → Notifications "Damage reports" choice (both on by default).

### iCal [6]

| Method     | Path                         | Roles | Notes                                                     |
| ---------- | ---------------------------- | ----- | --------------------------------------------------------- |
| GET / POST | `/properties/:id/ical-feeds` | A     | URL is write-only (never returned).                       |
| PATCH      | `/ical-feeds/:id`            | A     |                                                           |
| POST       | `/ical-feeds/:id/sync`       | A     | Manual trigger.                                           |
| GET        | `/ical-imports`              | A     | `?state=CONFLICT`                                         |
| POST       | `/ical-imports/:id/resolve`  | A     | `{ action: LINK\|REPLACE\|IGNORE, bookingId? }`. Audited. |

### Dashboard [2a]

| Method | Path              | Roles | Notes                                                                                                                                                                                                                                                                                                |
| ------ | ----------------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/dashboard`      | A     | `?month=YYYY-MM[&propertyId=]`. KPIs, "vs. previous month", revenue breakdown, property performance, needs attention, coming up. Every figure comes from the reporting module.                                                                                                                       |
| GET    | `/dashboard/year` | A     | `?through=YYYY-MM[&propertyId=]`. Year to date: each month from January through `through` (with whether it has ended, is under way or is to come) and the months together. Sums of the reporting module's month figures; occupancy, avg. nightly earnings and fee share recombined from their parts. |

Dashboard rules (approved 2026-10-06):

- **Period:** a past month is _complete_. The current month is _month to date_, and its cards say so. A future
  month is _booked so far_.
- **"vs. previous month"** shows only when all of these hold:
  - the viewed month has ended, and so has the previous one;
  - every property in scope had a plan in force for the whole previous month;
  - the previous month has no stays waiting on a payout.

  Otherwise the API returns `noComparisonReason`. Changes are relative, except occupancy, which is in points.

- **Needs attention:**
  - stays that have checked in with no payout or cleaning fee entered;
  - owner-borne expenses with no receipt;
  - properties with no plan in force this month;
  - invites pending for more than 7 days.

  "Months ready to finalize" joins in Phase 2b.

  The API lists at most ten of each kind and returns `counts` per kind. The dashboard shows one row per kind:
  several read as one ("3 stays waiting on payout"). The stays waiting on payout open a list where each stay's
  payout and cleaning fee are entered in one place (`PATCH /bookings/:id`).

- **Net to owners while payouts are missing:** when stays in the month are waiting on a payout, the breakdown
  shows what's counted so far ("$X counted so far · N stays waiting on payout · $Y expenses") instead of the
  net, so the net is never shown negative. The "owners would owe the difference" warning shows only once every
  stay in the month has its payout and the net is still negative. With no gross, the split bars are empty.

- **What's on the dashboard:** what needs attention today. The main column has KPIs, property performance, where
  the revenue went and **needs attention**, in that order. The rail has quick actions, coming up (the next 14 days,
  "Full calendar" opens the Calendar page), a **compact Supplies card** ("9 to restock · 8 low soon", the five most
  urgent items with property and level, "See all" opens Supplies) and damage reports. On a wide screen the two
  columns end level whichever property is chosen: the last card of the shorter column grows to the bottom of the
  other (damage reports, whose list scrolls, or needs attention; damage reports is never shorter than room for a
  report or two). There is no next-7-days timeline: coming up and the Calendar page cover the week ahead. The month
  calendar lives on the Calendar page, where a stay running into a new week repeats its label at the start of that
  week.

- **Year to date and trends:** the top card switches between **This month**, **Year to date** (the same four
  cards for January through the chosen month, each with a small bar per month, lettered J F M…, its value on
  hover, and the year's best month) and **Trends** (a line chart by month of gross revenue, TruPlan fees, net to
  owners, nights booked, occupancy or avg. nightly, with a table view). Clicking a Year to date card's bars opens
  that figure's trend in a dialog. The trend leads with the chosen month's figure, the month before it and the
  year's best month; it steps through months (‹ ›, arrow keys, or a click on the chart) and back through earlier
  years, until a year with no stays. Months still to come show as "booked so far". Every figure comes from
  `GET /dashboard/year` (other years with `through=YYYY-12`); the web app compares values but computes none.

- **Colours for state:** there is no orange in the app (`src/no-orange.test.ts` fails on it). Gold (`#D9AE3C`)
  marks what's low or needs attention (supplies running low, check-outs and their cleans, "not final yet"), the
  muted rose what's empty, green what's done.

- **Management fee per property:** `properties[].feeRateBps` is each property's plan rate this month (null
  without a plan). The fee line reads "22% on 2 properties" and names any 0% property as "owner-managed (0%)".

- **Coming up:** confirmed check-ins and check-outs (guest stays and owner stays) in the next 14 days, each
  property judged in its own time zone, at most 8 items, with a link to the full calendar. On the same day,
  check-outs come first.

- **KPI charts** (`docs/design/KpiCards.dc.html`, Option A). Each KPI card has one small chart, from fields the
  reporting module computes from records:
  - Gross revenue: `grossByStay`, each stay that makes up the month's gross, in check-in order: its
    `propertyId`, `checkInDate`, `checkOutDate` and `grossCents` (its gross in the month). These are complete
    stays' shares of the month plus cancelled stays that still paid out, and their `grossCents` sum exactly to
    `grossCents`. Stays waiting on a payout have no segment yet.
  - TruPlan fees: `feeShareBps`, the fee ÷ gross, half up. It is null with no gross.
  - Nights booked: `nightsByDay`, one entry per day with how many properties had that night booked and at
    how many it could be sold (owner stays and blocks can't).
  - Avg. nightly earnings: `nightlyLowCents` and `nightlyHighCents`, the lowest and highest of each complete
    stay's gross in the month ÷ its nights in the month, half up. This is the same rule as the average.

  The "vs. previous month" rules above are unchanged.

- **Empty panels** use the illustrations in `docs/design/EmptyIcons.dc.html` with its wording: revenue,
  bookings, receipts, expenses, coming up, all clear. Page-level empty states keep the sleeping guide.

### Onboarding [4b]

| Method | Path                              | Roles | Notes                                                                                                                   |
| ------ | --------------------------------- | ----- | ----------------------------------------------------------------------------------------------------------------------- |
| GET    | `/me/onboarding`                  | A O C | The caller's tours (built): one per role they hold, with `offer`. Checklists join it in the next step.                  |
| POST   | `/me/onboarding/tours/:role`      | A O C | `{ action: START \| STEP \| COMPLETE \| SKIP \| RESET, step? }`. Own progress only; a role not held is 404 (built).     |
| POST   | `/me/onboarding/checklists/:role` | A O C | `{ hidden: boolean }`. Hide or restore the checklist.                                                                   |
| POST   | `/me/onboarding/events`           | A O C | `{ key }`. Records a step that leaves no record of its own (e.g. "opened a statement"). Keys are allow-listed per role. |

### Audit

| Method | Path          | Roles | Notes                  |
| ------ | ------------- | ----- | ---------------------- |
| GET    | `/audit-logs` | A     | Filters. [1 API, 4 UI] |

---

## 7. Permissions matrix

**all** = any property · **own** = properties where the caller has an active
membership in that role · **self** = caller's own records · **assigned** =
cleans with `assignedCleanerId = caller` · — = denied (404).

| Resource                                                                    | Action                            | Admin | Owner                               | Cleaner                       |
| --------------------------------------------------------------------------- | --------------------------------- | ----- | ----------------------------------- | ----------------------------- |
| Me                                                                          | read / update                     | self  | self                                | self                          |
| Profile photo, preferences, notification settings                           | read / update                     | self  | self                                | self                          |
| Cleaner earnings                                                            | read                              | —     | —                                   | self                          |
| Clean (open: no cleaner yet)                                                | book                              | —     | —                                   | own                           |
| Cleaner time off                                                            | list / read                       | all   | —                                   | self                          |
| Cleaner time off                                                            | request / cancel                  | —     | —                                   | self                          |
| Cleaner time off                                                            | approve / decline                 | all   | —                                   | —                             |
| Notification                                                                | list / mark read                  | self  | self                                | self                          |
| Config                                                                      | read                              | ✓     | ✓                                   | ✓                             |
| User, Invite                                                                | any                               | all   | —                                   | —                             |
| Property                                                                    | list / read                       | all   | own                                 | own (no money or plan fields) |
| Property                                                                    | create / update / archive         | all   | —                                   | —                             |
| Property admin fields (default cleaner, cleaner pay, standard cleaning fee) | read                              | all   | —                                   | —                             |
| Property owner's name                                                       | read                              | all   | own                                 | —                             |
| Membership                                                                  | list / create / revoke            | all   | —                                   | —                             |
| Room                                                                        | list / read                       | all   | own                                 | own                           |
| Room                                                                        | write                             | all   | —                                   | —                             |
| Plan                                                                        | any                               | all   | —                                   | —                             |
| Property plan                                                               | read                              | all   | own                                 | —                             |
| Property plan                                                               | assign                            | all   | —                                   | —                             |
| Booking                                                                     | list / read                       | all   | own (no guest PII; ownerGross only) | —                             |
| Booking                                                                     | create / update / cancel          | all   | —                                   | —                             |
| Calendar                                                                    | read                              | all   | own                                 | —                             |
| Expense                                                                     | list / read                       | all   | own, `bearer = OWNER`               | —                             |
| Expense                                                                     | write / void                      | all   | —                                   | —                             |
| Receipt                                                                     | list / read file                  | all   | own, OWNER-borne                    | —                             |
| Receipt                                                                     | create / void                     | all   | —                                   | —                             |
| Upload URL                                                                  | create                            | all   | —                                   | own (clean/damage photos)     |
| Property cover photo                                                        | view                              | all   | own                                 | own                           |
| Property cover photo                                                        | set / remove                      | all   | —                                   | —                             |
| Property                                                                    | delete (no financial records)     | all   | —                                   | —                             |
| Statement                                                                   | list / read                       | all   | own, RELEASED only (owner portal)   | —                             |
| Statement                                                                   | create / finalize / release       | all   | —                                   | —                             |
| Statement                                                                   | delete (DRAFT, no adjustments)    | all   | —                                   | —                             |
| Adjustment                                                                  | any                               | all   | — (seen as statement lines)         | —                             |
| Property summary                                                            | read                              | all   | own                                 | —                             |
| Portfolio and TruHost reports                                               | read                              | all   | —                                   | —                             |
| Clean                                                                       | list / read                       | all   | own (no pay fields)                 | own                           |
| Clean                                                                       | create / update / cancel          | all   | —                                   | —                             |
| Clean                                                                       | start / complete / add photo      | all   | —                                   | own + assigned                |
| Clean pay fields                                                            | read                              | all   | —                                   | assigned (self)               |
| Cleaner payment                                                             | create / list / void              | all   | —                                   | —                             |
| Clean photo                                                                 | read file                         | all   | own                                 | own                           |
| Clean photo, damage photo                                                   | update / delete                   | —     | —                                   | —                             |
| Supply item                                                                 | list / read                       | all   | own                                 | own                           |
| Supply item                                                                 | write                             | all   | —                                   | —                             |
| Supply status                                                               | create                            | all   | —                                   | own                           |
| Supply status                                                               | history                           | all   | own                                 | —                             |
| Damage report                                                               | list / read                       | all   | own, not DRAFT                      | own submitted + self drafts   |
| Damage report                                                               | create                            | all   | —                                   | own                           |
| Damage report                                                               | edit draft / submit / add photo   | all   | —                                   | self                          |
| Damage report                                                               | delete (unsent; resolved: admins) | all   | —                                   | self, unsent only             |
| Damage report                                                               | change status                     | all   | —                                   | —                             |
| iCal feeds and imports                                                      | any                               | all   | —                                   | —                             |
| Audit log                                                                   | read                              | all   | —                                   | —                             |
| Onboarding progress                                                         | read / update                     | self  | self                                | self                          |

**Required negative tests** (built in Phase 1 and extended each phase):

- Owner A gets nothing from property B: bookings, expenses, receipts,
  statements, summaries, cleans, photos, damage reports, supplies or file
  URLs.
- Cleaner A gets nothing from property B either.
- A cleaner can't act on someone else's clean, or see another cleaner's pay.
- A revoked membership loses access immediately. A deactivated user gets 401. An uninvited Clerk user gets 403.
- An admin who owns property A gets the same admin access everywhere, and
  the owner view of A shows exactly what any other owner would see.

---

## 8. Assumptions

- **A1** Single company: no `Organization`.
- **A2** One staff role (ADMIN).
- **A3** CAD only.
- **A4** Users are created at invite time (INVITED) and linked on first sign-in
  by verified email. The first admin comes from a bootstrap CLI, since there
  is no admin yet to invite them.
- **A5** Every non-archived room needs BEFORE and AFTER photos, evaluated at
  completion.
- **A6** Photos are uploaded only while a clean is IN_PROGRESS.
- **A7** GUEST and OWNER_STAY checkouts each create one turnover clean.
  BLOCKs don't.
- **A8** Cleaners see cleans and windows, not bookings or guest names. Owners
  never see guest PII.
- **A9** Photo originals (with EXIF) are kept as evidence.
- **A10** R2 enforces `x-amz-checksum-sha256` on presigned PUTs (verified in
  Phase 2; the fallback is server-side hashing on attach).
- **A11** The monthly fee is rounded once, half-up, on the month total, not
  per booking.
- **A12** Plan changes start on the 1st of a month.
- **A13** _(Decided 2026-10-06.)_ A cancelled stay that still pays out
  counts as revenue in its check-in month, with zero nights booked.
- **A14** Statements are finalized in month order per property.
- **A15** The cleaner owed for a clean is the assignee at completion. Admins
  can complete on a cleaner's behalf, but the pay still goes to the
  assignee.
- **A16** _(Decided 2026-10-06.)_ OWNER_STAY cleans pay the cleaner as
  usual, and the owner is charged the property's standard cleaning fee as an
  owner-borne expense ([§4](#4-computed-metrics-and-statements)).
- **A17** The web app is a static SPA: no SSR or SEO, and only signed-in
  users use it.

---

## 9. Open questions (non-blocking)

Still open:

- **N5 Negative months:** when expenses exceed revenue, release is blocked.
  The owner-owes flow (carry forward vs. request payment) stays in "Later".
- **N16 Tour copy:** who writes and reviews the tour and checklist wording for each role?

Resolved (kept for traceability; 2026-10-06 unless noted):

| #    | Question                                    | Decision                                                                                                              |
| ---- | ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Q1   | Several owners per property?                | Yes, as built.                                                                                                        |
| N1   | Who pays for the clean after an owner stay? | The owner: an owner-borne CLEANING expense at the property's standard cleaning fee.                                   |
| N2   | "ADR" label                                 | Show "Avg. nightly earnings", not ADR.                                                                                |
| N3   | Cancelled stay that still pays out          | Revenue in its check-in month, zero nights.                                                                           |
| N4   | Airbnb's fee on the cleaning fee            | Owners absorb it; gross = payout − full cleaning fee.                                                                 |
| N6   | Expense month                               | Purchase date (the date on the receipt).                                                                              |
| N7   | Lockbox codes                               | Not stored in the app. Revisit with proper secret handling ("Later").                                                 |
| N8   | Clean assignment and timing                 | Default cleaner per property, admin override per clean; a cleaner may start any time on the scheduled day.            |
| N9   | Mistaken cleaner payment                    | Voidable with a required reason; never deleted; audited.                                                              |
| N10  | Bad photos                                  | Later: a separate flag record; photos stay immutable.                                                                 |
| N11  | Damage cost recovery                        | Later: claim status and amount recovered on damage reports.                                                           |
| N12  | Supplies                                    | TruHost restocks and records an owner-borne SUPPLIES expense with a receipt.                                          |
| N13  | Domains and invite email                    | Not chosen: env vars with placeholders. Invite emails sent by us through Resend, not Clerk.                           |
| N12b | Low supply alerts                           | Admins and owners on LOW and OUT, in-app and email per their Settings (both on by default). Built early (2026-10-13). |
| N14  | Owner stay cancelled after its clean        | The cleaning charge stands unless an admin voids it, with a reason, audited.                                          |
| N15  | Mascot design                               | Resolved 2026-10-07: three guides (Sage, Juniper, Pip) from `docs/design`, chosen per user; built in PR #9.           |

---

## 10. Build order

Each phase ends with something you can run. Tests are written in each phase,
never deferred.

### Phase 0: Scaffold ✅

pnpm + Turborepo, `apps/api` (Nest 12), `apps/web` (Vite + React + TanStack
Router/Query + Tailwind 4 + Clerk), `packages/shared`. `GET /health`.

### Phase 1: Identity, access and properties ✅

Built:

- Prisma 7 schema and initial migration: User, Invite, Membership, Property,
  Room, Plan, PropertyPlan, AuditLog, IdempotencyKey, plus raw SQL for
  `btree_gist`, the partial membership unique index, plan-period CHECK and
  EXCLUDE constraints, the plan-rate immutability trigger, the append-only
  audit trigger, and the lower-case email CHECK.
- `AuthGuard` (Clerk token → our User + memberships on every request, with
  first-sign-in linking), `AccessService` + `policy.ts`, `AuditService`,
  three-guard rate limiting (per-IP before auth, per-user after), RFC 9457
  errors, zod request validation, and response schemas that strip undeclared
  fields.
- Routes: `/health`, `/me`, `/config`, users, invites, properties,
  memberships, rooms, plans, property plan, audit logs.
- Tests:
  - an authz matrix covering every route × 6 actors + anonymous, with a
    route-coverage meta-test;
  - e2e tests for linking, redaction, invites, last-admin protection, plan
    locking, DB constraints and rate limits;
  - unit tests for access, audit diffs and dates, and a compile-time
    shared-enum drift check.
- `packages/api-client`: OpenAPI → `openapi-fetch` types. CI fails on drift.
- Bootstrap CLI: TruPlan 22%, first admin, optional first property with the
  admin as owner.
- Web:
  - Clerk sign-in/up and a role-aware shell.
  - Admin screens: properties (create, edit, archive), rooms (add,
    reorder, archive), members, plan assignment, team (invite, resend,
    revoke, deactivate) and plans.
  - Owner and cleaner screens: My properties and the property view.
  - Account page.
- CI: GitHub Actions with Postgres 17: prettier, lint, typecheck, unit,
  e2e, build, OpenAPI drift.

Deferred, by design:

- The idempotency-key interceptor (the table exists) ships with the first
  cleaner POSTs in Phase 3.
- Audit-log viewer UI ships in Phase 4. The API is already there.
- Plan assignment can't yet check for finalized statement months. It gets
  that check in Phase 2b (marked `TODO(phase 2b)`).

**Run:** `pnpm --filter @truhost/api bootstrap -- --admin-email … --property-name …`,
then `pnpm dev`. Sign in with that email (Clerk dev instance), edit the
property and rooms, invite a test cleaner, sign in as them and see only that
property.

### Phase 2a: Bookings, expenses, receipts, owner dashboard + first deploy

First, Phase 1 follow-ups from the 2026-10-06 answers ✅ (PR #2):

- Migration to drop `Property.accessInstructions`, and its removal from the
  API, policy (`property:readAccessInstructions`), web forms, fixtures and
  tests (N7).
- Add `Property.defaultCleanerId` and `standardCleaningFeeCents`, with
  validation (the default cleaner must be an active cleaner of the
  property). Revoking that cleaner's membership clears the default (N8).
- Invites through Resend: an `EmailSender` interface with a Resend
  implementation and a fake for tests; Clerk invitations with
  `notify: false`; `WEB_URL`, `EMAIL_FROM` and `RESEND_API_KEY` env vars with
  placeholders (N13).

Then: Booking (with the overlap constraint and its tests), Expense
(including `source`/`cleanId`), Receipt, StoredFile and R2. The reporting
functions, including cancelled-with-payout handling. Owner dashboard (nights,
gross, fee, expenses, net, avg. nightly earnings, calendar, receipts). Deploy: Railway (API),
Neon (prod), Cloudflare Pages (web), R2 bucket.
**Run:** on the deployed site, enter last month's real bookings for your
property and see the owner dashboard.

### Phase 2b: Owner statements

OwnerStatement, lines, adjustments, finalize/lock/release, the TruHost
revenue report, and statement screens for admin and owner.
Admin side built 2026-10-15 (Statements page, statement page with PDF preview, PDF stored at release, release email,
`seed:dev` releases last month for both test properties), then the owner portal (§6 "Owner portal", decision log).
Next: the TruHost revenue report.
Finalizing a statement is a milestone: the admin sees the celebrating guide
(`SuccessNotice`), not the plain confirmation.
**Run:** finalize and release last month's statement, then try to edit a
locked booking (409) and add an adjustment that lands on the next month.

### Phase 3: Cleaning and cleaner pay

Clean (auto from bookings, assigned to the property's default cleaner),
CleanPhoto, the state machine and its guard (including the scheduled-day
start rule), cleaner pay, payments with void and the owner-stay cleaning
charge. Supplies and supply alerts were built early (2026-10-13); Phase 3
adds a supplies step to the clean walkthrough. Mobile-first cleaner screens:
schedule, room checklist with camera upload, earnings. Admin schedule board,
assignment and pay run. Completing a clean is a milestone: the
cleaner sees the celebrating guide (`SuccessNotice`).

**Status (2026-10-21), built in parts:**

1. **Built: cleans and the cleaner's day.**
   - `Clean` and `CleanPhoto`, with `clean_guard` (allowed moves only, a COMPLETE clean frozen, completing needs
     every photo) and `clean_photo_guard` (immutable, added only while IN_PROGRESS).
   - Turnovers follow their stays in the booking's transaction (`cleans/turnover.ts`). The migration backfilled
     turnovers for stays checking out on or after its day; past stays get none.
   - `GET /cleans`, `GET /cleans/:id`, `GET /cleans/:id/photos`, start, photos and complete.
   - Cleaner screens: the schedule (their landing page), the clean walkthrough and their next cleans on each property
     page. The cleaner tour covers them (version 2).
   - **The clean's checklist (2026-10-23),** worked in order, each step opening once the ones before it are done:
     (1) a BEFORE photo of every active room; (2) "Any damage?" (`Clean.damageFound`): no moves on, yes needs a
     damage report sent from the clean (`DamageReport.cleanId`, at the same property, fixed); (3) a stock count of
     every active supply (`SupplyStatus.cleanId`), which lists what's at or below its restock point; (4) an AFTER
     photo of every room; (5) "Clean finished" (COMPLETE), which notifies the active admins and the property's owners
     (`CLEAN_COMPLETED`, in-app and email, a "Cleans finished" setting). `GET /cleans/:id` returns the checklist
     (`checklist.current` is the step to do) and what the caller may do (`can`). The database backs the order:
     `clean_prep_done()` is checked by `clean_photo_guard` (AFTER photos) and `clean_guard` (completing, and
     `damageFound` frozen once complete); `supply_status_clean_guard` keeps a count on a clean in progress at the
     item's property.
   - **Booking open cleans (2026-10-25).** A clean with no cleaner (a property with no default cleaner) is open:
     the property's cleaners see it on their schedule with its pay and book it (`POST /cleans/:id/book`). Exactly
     one cleaner gets it (conditional update; others get 409), never on a day of their approved time off. The admins
     are told (in-app and email, an admin-only "Cleans booked" setting); owners aren't.
   - **Cleaner time off (2026-10-24).** `TimeOffRequest`: a cleaner asks for days to be kept free (holiday, time off,
     other work, something else; inclusive dates from today, at most 90). The admins are told (in-app and email, a
     "Time off requests" setting for admins; `Notification.propertyId` is null for it) and approve or decline it
     with an optional note; owners never see time off. Each request lists the cleaner's cleans in its dates, to
     reassign. The cleaner sees its status, can cancel it, and their approved days are shaded on their calendar.
     The database keeps a cleaner's pending and approved requests from overlapping (exclusion constraint), and
     `time_off_guard` stops deletes, keeps what was asked for fixed and moves the status forward only.
2. Next: the admin schedule board (`PATCH`, `POST /properties/:id/cleans`, cancel).
3. Then: cleaner pay (payments, void, the cleaner's earnings, the admin pay run, `cleanerPaymentId`).
4. Then: the owner side (Care photos, the owner-stay cleaning charge from the completed clean).
   **Run:** a booking creates a clean, a cleaner completes it on a phone
   (completion is refused while a photo is missing), and the admin records the
   payment. Marking an item OUT shows an alert to admins and owners and emails
   the admins.

### Phase 4: Damage reports and audit viewer

Damage reports were built early (2026-10-14); Phase 4 adds linking a report to the clean it was found in, and the
audit viewer.

**Run:** file a report from a phone, triage it as admin and see it as the
owner.

### Phase 4b: Guided onboarding (with the guides)

**When:** after Phase 4, and before the first owner outside TruHost is invited. By then every feature the tours
describe exists, and the first outside owner gets the guided experience.

**Goal:** a new user of any role understands their portal in a few minutes without a call from us. Onboarding
never blocks work: every tour can be skipped, and anything skipped can be replayed.

**Guides (already built, PR #9).** The characters, the saved choice and their everyday placements exist
before this phase. Phase 4b adds the tours and checklists around them and reuses what is there:

- **Characters:** Sage (owl), Juniper (pine marten) and Pip (chickadee), from `docs/design/Mascots.dc.html`. Each
  user picks one; it is `User.guide` (default Sage), shown on `GET /me` and changed with `PATCH /me`.
- **Component:** `Guide` in `apps/web/src/components/guide/`, with `character`, `pose` and `size`. One base
  drawing per character; poses swap only arms, eyes and props (`docs/design/Poses.dc.html`). Every pose has a
  text alternative (`decorative` hides it where the name is already shown). The idle animations stop under
  `prefers-reduced-motion`.
- **Poses and what they are for:**
  - waving: the role's welcome screen;
  - pointing: tour steps;
  - sleeping: page-level empty states;
  - celebrating: milestones;
  - thinking: drawn, not used yet.
- **Picker:** `GuidePicker` ("Choose your guide", `docs/design/Onboarding.dc.html`) is in Settings. The welcome
  screen reuses it, so a new user can pick before the tour starts.
- **Empty states:** `EmptyState` has two sizes. The default, page-level size shows the sleeping guide, at most one
  per screen. `size="compact"` (inside panels such as the dashboard cards) keeps a small icon and no guide.
- **Success:** routine actions (saved, updated, invite sent) get the small plain `Confirmation`. `SuccessNotice`,
  the celebrating guide on the deep-green banner, is reserved for milestones:
  - completing a clean with every photo (Phase 3);
  - finalizing a statement (Phase 2b);
  - finishing a role's checklist (this phase).

  "Firsts" such as the first booking entered are checklist steps that tick off, not banners.

- **Restraint:** no guide on money figures, statements' contents or error messages, where it would undercut
  trust.

**This phase adds:** the welcome screen (waving guide, picker, "Start the tour"), the tour steps (pointing guide)
and the checklist completion milestone.

**Status (2026-10-19):** the welcome, the tours and Help are built: `OnboardingProgress`, `GET /me/onboarding` and
`POST /me/onboarding/tours/:role` in the API (`onboarding` module), and in the web app the welcome, the tour and Help
(`components/onboarding/`, content in `lib/tours.ts` and `lib/help.ts`). Next: the checklists (`OnboardingEvent`,
`checklistHiddenAt`, `POST …/checklists/:role` and `…/events`, Help's "Show my checklist"). Until then the welcome
lists what the tour covers where the design shows the checklist.

**Welcome tours, one per role.** Shown on first sign-in for each role a user holds, one at a time (admin, then owner,
then cleaner). An admin who also owns a property gets only the admin tour: admins use the admin pages, not the owner
portal. Invited teammates are admins, so they get the admin tour on their first sign-in. Closing the welcome puts it
off until the next visit; "Skip for now" records a skip, and Help replays any tour.

- **Steps** are anchored to real UI through `data-tour="…"` attributes: a highlighted element and a popover with
  text, Back/Next, step count and Skip.
- **Phones** (most cleaners) get a bottom sheet instead of an anchored popover.
- **Keyboard:** fully usable. Focus moves into the step, Escape skips, and focus returns where it was.
- **Missing anchors:** a step whose element isn't on screen (e.g. no bookings yet) shows centred, without a
  highlight. Steps marked optional (cards that only appear with data, such as Coming up) are passed over instead.
- **Steps that open pages:** a step names its page; the tour opens it, waits for the element, and scrolls it into view.
- **Content:**
  - **Owner:** month at a glance and what each figure means (gross, TruPlan fee, net), statements and when
    money is released, receipts, the calendar, before/after photos, damage reports, profile.
  - **Cleaner:** today's schedule, starting a clean on its day, the room photo checklist (before and after,
    every room), supply levels, reporting damage with photos, earnings and pay status. Until Phase 3 builds cleans,
    the tour covers what exists: their properties, supply levels, reporting damage, rooms, and where cleans will appear.
  - **Admin:** dashboard and the property switcher, properties and rooms, plans, inviting owners and cleaners,
    entering bookings and payouts, expenses with receipts, statements, needs attention.

**Checklists, one per role, completing from real actions.** A checklist card on the role's home screen (admin
dashboard rail, owner property page, cleaner schedule) with a progress count. Step completion is **derived from
records** wherever a record exists, the same principle as rule 2, so it can't drift from reality:

| Role    | Steps (done when …)                                                                                                                                                                                                                     |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Admin   | A property exists · it has rooms · a plan is in force · default cleaner and fees are set · an owner is invited · a cleaner is invited · a booking has a payout entered · an expense has a receipt · a statement is finalized (Phase 2b) |
| Owner   | Phone number added · a statement for their property has been opened* · a receipt has been viewed* · the cleaning photos for a clean have been opened*                                                                                   |
| Cleaner | Phone number added · a clean has been started · a clean is COMPLETE with every photo · supply levels recorded · the earnings page has been opened*                                                                                      |

\* Steps that leave no record of their own are recorded once, as an allow-listed `OnboardingEvent`, when the user
does the thing. They are never inferred from page views elsewhere.

- When the last step is done, the card shows a `SuccessNotice` milestone once, then hides itself.
- Users can also hide it themselves, and restore it from Help.

**Help.** A "Help" item in the profile menu and the sidebar with:

- "Replay the welcome tour" (per role held);
- "Show my checklist";
- short "How do I…" answers per role (static content in the web app for now).

**Data model** (progress per user, per role):

```prisma
enum OnboardingRole { ADMIN OWNER CLEANER }
enum TourStatus { NOT_STARTED IN_PROGRESS COMPLETED SKIPPED }

/// UI progress only; checklist completion is derived from records (or OnboardingEvent), never stored here.
model OnboardingProgress {
  userId            String         @db.Uuid
  role              OnboardingRole
  tourStatus        TourStatus     @default(NOT_STARTED)
  /// Last step seen, so an interrupted tour resumes where it stopped.
  tourStep          Int?
  /// Bumped in code (`TOUR_VERSIONS`, packages/shared) when a tour changes materially; a lower stored version
  /// re-offers the tour once.
  tourVersion       Int            @default(1)
  /// Added with the checklists (not built yet).
  checklistHiddenAt DateTime?      @db.Timestamptz
  updatedAt         DateTime       @updatedAt @db.Timestamptz

  @@id([userId, role])
}

/// One-time facts that have no record elsewhere (e.g. "owner opened a statement"). Keys are allow-listed per role.
/// Added with the checklists (not built yet).
model OnboardingEvent {
  userId     String   @db.Uuid
  key        String
  occurredAt DateTime @default(now()) @db.Timestamptz

  @@id([userId, key])
}
```

**Rules:**

- Progress is per user and visible only to that user. Admins don't read other users' onboarding state.
- No analytics or third-party tracking.
- Checklist logic lives in the API (`onboarding` module), like every other derived figure, and the web app only
  renders it.

**Tests:**

- Unit tests for each role's checklist derivation from records.
- e2e for progress per user and role, skip/replay/resume, hidden checklist, event allow-listing, and that one
  user can't read or change another's progress (authz matrix).
- Component tests for tour focus management, Escape, reduced motion and the missing-anchor fallback.
- Screenshots of each role's tour on desktop and phone.

**Run:** invite a test owner and a test cleaner. Each sees their welcome tour on first sign-in, and their
checklist ticks off as they do real things. Skip a tour, replay it from Help, and sign in on a phone as the
cleaner to see the bottom-sheet tour.

### Phase 5: Hardening

Sentry, backups and PITR drill, R2 bucket lock for evidence prefixes,
security review, rate-limit tuning, Redis if scaled out, privacy policy page.

### Phase 6: iCal sync

IcalFeed, IcalImport staging, scheduled sync (Railway cron), conflict review
UI, and a "needs financials" queue.

### Later

- **Owner owes TruHost:** a month where expenses exceed revenue (net < 0).
  Options: carry the balance forward as an automatic adjustment on the next
  statement, or issue a payment request. Decide before the first negative
  month.
- Expo app (`apps/mobile`) on the same API.
- PMS integration (`source = PMS`).
- Notifications for other events (new damage reports, statement released, …), reusing the Phase 3 `Notification` model.
- Clerk webhook for `user.deleted`.
- **Access codes** (lockbox and door) with proper secret handling: encrypted
  at rest, revealed per request to the assigned cleaner on the clean's day,
  and every reveal audited (N7).
- **Photo flags:** an admin can flag a clean or damage photo as invalid
  with a reason. The flag is a separate record (`PhotoFlag`), so photos stay
  immutable (N10).
- **Damage claims:** claim status and `amountRecoveredCents` on damage reports
  (e.g. AirCover), possibly flowing into a statement adjustment (N11).

---

## 11. Decision log

| Date       | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-10-05 | Web is a Vite + React SPA (TanStack Router/Query, Tailwind 4) on Cloudflare Pages, replacing Next.js. Clerk React SDK in the browser, bearer token to the API.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 2026-10-05 | TruHost keeps the guest cleaning fee and pays cleaners per clean. Owner gross = payout − cleaning fee.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 2026-10-05 | One plan, TruPlan, at 22% of the month's owner gross. Net = gross − fee − owner-borne expenses ± adjustments.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 2026-10-05 | Monthly owner statements (DRAFT → FINALIZED → RELEASED) replace invoicing. Stripe Invoicing dropped.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 2026-10-05 | Per-night revenue split across month boundaries.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 2026-10-05 | Not GST-registered. Tax fields kept but disabled by `TAX_FIELDS_ENABLED`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 2026-10-05 | API on Railway US West. Neon in the same region. No Canadian residency requirement.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 2026-10-05 | Tests on local Postgres (WSL), Neon branch for dev, Postgres service in CI.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2026-10-05 | iCal imports go through an `IcalImport` staging table. Conflicts are resolved by an admin and never hit the overlap constraint.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 2026-10-05 | Invited users are linked on first authenticated request (no webhook dependency).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 2026-10-05 | Prisma 7.10 (stable). Prisma 8 is still a release candidate; revisit when it is GA.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 2026-10-05 | No `nestjs-zod` (it doesn't support Nest 12). zod 4's `z.toJSONSchema` feeds `@nestjs/swagger`, with a small `ZodPipe` and `@ZodResponse`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 2026-10-05 | The typed client lives in `packages/api-client` (generated from OpenAPI, committed, drift-checked in CI) so web and mobile share it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 2026-10-05 | Rate limiting uses two throttler guards around auth: `ip-*` tiers before it and `user-*` tiers after it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 2026-10-06 | Several owners per property (Q1).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 2026-10-06 | Owner stays: owner is charged the property's standard cleaning fee as an owner-borne expense (N1).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 2026-10-06 | "Avg. nightly earnings" replaces "ADR" in all UI and API naming (N2).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-10-06 | Cancelled stays that still pay out: revenue in the check-in month, zero nights (N3).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 2026-10-06 | Owners absorb Airbnb's fee on the cleaning fee (N4).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 2026-10-06 | Expenses dated by purchase date (N6).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-10-06 | No lockbox/door codes in the app until proper secret handling exists; `accessInstructions` is removed (N7).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2026-10-06 | Default cleaner per property with per-clean override; cleaners start on the scheduled day (N8).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 2026-10-06 | Cleaner payments are voidable with a required reason; payment lines are immutable history (N9).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 2026-10-06 | TruHost restocks supplies as owner-borne receipted expenses (N12).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 2026-10-06 | Invite emails sent by us via Resend (Clerk invitations with `notify: false`); URLs and sender are env vars with placeholders until domains are chosen (N13).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 2026-10-06 | Supply alerts on a change into LOW/OUT: admins in-app (email too on OUT), owners in-app and on their dashboard; built in Phase 3 (N12b).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 2026-10-06 | System-created owner-stay cleaning charges stand if the stay is later cancelled; only an admin void (reason required, audited) removes them (N14).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 2026-10-07 | Guide characters (Sage, Juniper, Pip), chosen per user. Sparing use: a sleeping guide only in page-level empty states (one per screen at most), compact empty states inside panels; routine actions get a plain confirmation; the celebrating `SuccessNotice` is for milestones only (completing a clean, finalizing a statement).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 2026-10-07 | Guided onboarding is Phase 4b: role-specific tours (with the user's chosen guide), checklists derived from real records, skippable and replayable from Help, progress stored per user. Ships before the first outside owner is invited.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 2026-10-08 | Property cover photos stay in the private R2 bucket (no public objects). Speed comes from browser-made renditions (card-sized for lists), links returned inline with the property, and links signed per 4-minute window so browsers cache them. A public CDN bucket was considered and not chosen.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 2026-10-08 | Sign-in is our own page on Clerk's `useSignIn` hook (no Clerk UI): email and password, Google, forgot password by emailed code, and the new-device code. No sign-up link; invited people still join through their invitation link (Clerk's sign-up component, Restricted mode). Design: `docs/design/Login.dc.html`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 2026-10-09 | Properties can be deleted only while they have no bookings, expenses or receipts (e.g. added by mistake): then everything that belongs to them goes, including photos and stored files, and the audit log keeps a record. Any other property is archived, keeping its records (rule: never hard-delete money, documents or evidence; CRA record keeping). The photo and file guards allow deletion only inside that property's delete transaction (`truhost.deleting_property`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 2026-10-09 | Settings has four sections: Profile, Security, Notifications, Preferences. Security is ours on Clerk's hooks (no Clerk UI): change or add a password, two-step verification with an authenticator app and backup codes (also accepted at sign-in), signed-in devices, and our own "Confirm it’s you" step when Clerk asks for a recent sign-in. Profile photos are one 256px JPEG per person, made in the browser and kept in the private bucket under `users/{id}/avatar/`; replacing or removing one deletes the old file. Notification choices are stored now, per role, and read by each notification as its feature lands. Week start and reduced motion are per user. Email changes stay with TruHost (our database holds the email).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2026-10-09 | Owners and cleaners get separate property screens. Owners use `/properties/:id` (figures, plan, stays, expenses). Cleaners use `/cleaner/properties/:id`: name, address, stay times and rooms only, with no financial section rendered or fetched; cleans join it in Phase 3. A membership's role picks the screen, so someone who owns one property and cleans another gets each view where it applies. Admin pages, other people's properties and unknown addresses show one "This page isn't available" page with a way home, never a blank screen, and never saying which of the three it is. The notifications bell is hidden (`lib/features.ts`) until notifications are sent.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 2026-10-10 | Rooms are a type plus an optional label, and their names are derived ("Kitchen", "Bedroom 2", "Bedroom · Primary"), so they stay consistent and can't drift from the type. Unlabelled rooms of a type are numbered by their place among all rooms of that type in walkthrough order. No two active rooms share a name. `position` is the walkthrough order the photo checklist and owner photo view will use. The migration kept old names as labels unless they only repeated the type (alone, with a number, or a bare number), and numbered any labels that would have clashed. Deleting a room archives it, since clean photos will reference rooms. Admins set up an empty property with per-type counts in one step.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 2026-10-10 | Room numbers are stored, not derived from the walkthrough order: reordering renamed rooms ("Bedroom 2" and "Bedroom 3" swapped), which would show owners and cleaners a different room under a familiar name once photos reference rooms. Every room gets the next free number for its type at creation and keeps it; deleted rooms keep theirs, so a number is never reused for a different room. The only rename left is the first of a type gaining its number when a second arrives ("Kitchen" → "Kitchen 1"). The migration numbered existing rooms once from the walkthrough order, so no name changed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 2026-10-13 | Stays calendar: guest stays are coloured by booking channel (Airbnb rose, Vrbo blue, Booking.com amber, Direct sage, other channels grey); owner stays stay lavender and blocks are grey stripes. The key lists only what appears on the calendar that month (and "Clean to schedule" only when a check-out falls in it), so it never fills with channels that aren't there; an empty month has no key.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 2026-10-13 | Stays calendar bars run from the middle of the check-in day to the middle of the check-out day, as on Airbnb and Vrbo, so a stay visibly ends on its check-out day and a same-day turnover shows as two bars meeting in one cell (sharing a lane). A stay checking out on the 1st shows as half a day on that month.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 2026-10-13 | Admins who own properties themselves add them from My properties ("Add property"): the property is created with them as its owner in one transaction (`ownedByMe`), so it appears there straight away. Owners and cleaners still can't add properties; TruHost adds them.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 2026-10-13 | Staff-owned properties pay no management fee: a 0% plan, "Own property" (fixed id `OWN_PROPERTY_PLAN_ID`, created by migration, can't be archived), so fees, summaries and statements need no special case. Adding a property from My properties puts it on this plan. An admin who owns a property already on another plan can correct every month so far to it from the property page (allowed now because no statement has been finalized; Phase 2b adds that guard). The owner property page was redesigned (photo banner, the month led by net, stays by channel, expenses, management fee, details, rooms), and admins can edit their properties from My properties and the property page.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 2026-10-13 | Supplies built ahead of Phase 3, as a health bar rather than four named levels: each item has a level from 0 to 100% (people tap Full, ¾, ½, ¼ or Empty) and its own restock point (25% by default). Reaching the restock point or empty notifies the admins and the property's owners, in-app (the bell, now shown to admins and owners) and by email, per their Settings; cleaners report levels and get no notifications. Admins set a property up from a list of common supplies. The Supplies page (admin) and a Supplies card on the dashboard list, by property, what needs restocking now and what's close to it (within one tap, 25 points, of its restock point). Supply readings no longer link to a clean; Phase 3 can add that.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 2026-10-14 | Sign-in checks tell "couldn't check" from "invalid": when Clerk can't be reached (network blip, outage, missing keys), the API answers 503 `AUTH_UNAVAILABLE` (logged as a warning) instead of 401, and the app offers Try again as well as Sign out. `CLERK_JWT_KEY` is set in every environment so tokens are checked without calling Clerk; the API warns at startup without it. An ended session (401) asks the person to sign in again; the API being unreachable says to check the connection.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 2026-10-14 | The admin Calendar page shows the month at a glance (nights booked and guest stays from the dashboard read, so the API's reporting stays the only source; check-ins and cleans to schedule counted from the stays on screen, with the next of each), bars that name the guest ("Andrew · 8 nights"; the dashboard calendar too), and the month's arrivals and departures beside it. Clicking a stay, on the calendar or in the list, opens its booking to edit; "Add booking" adds one. The Bookings page gets the month's money at a glance (owner gross, payouts entered, cleaning fees, avg. nightly earnings, all from the dashboard read), quick filters (waiting on payout, upcoming, in house, owner stays and blocks, cancelled), a status for every stay (upcoming, in house, checked out), and "Add payout" where one is missing.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2026-10-14 | Damage reports built ahead of Phase 4, for claims with the booking sites (e.g. AirCover). Cleaners and admins report damage with photos, the day it was found, the room and the stay believed responsible (picked from stays around that day); a report is a draft until sent, sending needs a photo, and locks the details. Admins and the property's owners are told (Settings: "Damage reports", on by default); owners see sent reports read-only, without guest names. Admins move reports on (acknowledged, claim filed with its reference, resolved with a note), forward only and audited; screens count down the 14-day AirCover window. Photos are evidence: immutable, two JPEG renditions made in the browser. The database enforces all of it (triggers, composite FKs, CHECKs). A property with damage reports can't be deleted. `cleanId` waits for cleans (Phase 3/4).                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 2026-10-15 | Owner statements, admin side. Adjustments are flat signed amounts with a required reason, optionally linked to the finalized statement they correct, outside the fee base (TruPlan is 22% of gross only), replacing the REVENUE / EXPENSE / OTHER kinds. They're added to a specific draft rather than "landing" on the next one. Stays whose payout isn't entered no longer block finalizing: finalize asks for explicit confirmation and copies them at $0 (the booking form's "Payout received" is what marks a payout received). Owner-stay cleaning (the property's standard cleaning fee per owner stay, in its check-out month) is computed from the bookings until Phase 3 creates it from the completed clean; dashboards include it in owner expenses so they agree with statements. The lock covers only fields that feed a statement, so guest details and notes stay editable. Released statements get a PDF made with PDFKit, stored with its SHA-256; the release email to owners is built but off (`STATEMENT_EMAILS_ENABLED`) until the owner pages exist.                                                                                                                                                                                                                                                           |
| 2026-10-15 | Owner portal. Owners (people with an OWNER membership who aren't staff) get their own pages under `/owner` (Home, Calendar, Statements, Care) in the same app shell as admins (green sidebar, top bar with the property switcher, with "All properties" when they own several, avatar menu), and a bottom tab bar instead of the menu drawer below 768px. Page content follows the owner design brief; its top pill nav wasn't used, to keep one shell. Owners read only through the owner API (`/v1/owner/...`, policy `owner:portal`): released statements only and owner-safe fields; the admin statement routes stay admin-only. Home: the latest released statement (summed over "All properties"), this month estimated from the stays booked, the year to date from released statements (occupancy and avg. nightly earnings from the reporting functions over those months), net by month, the next stays, and recent owner-paid expenses and released adjustments ("Good to know", hidden when empty). "Message TruHost" emails `CONTACT_EMAIL`. Care is an empty state until cleans exist (Phase 3), and "Latest clean" isn't shown yet. The release email is on and links to the statement's owner page. Owners now land on `/owner`; the earlier owner property page (`/properties/:id`) stays for admins' My properties. |
| 2026-10-16 | The owner's home shows a Supplies card: each item's level at their properties (as the cleaners last reported it), out, running low and low soon first, with a count line per property and "Show all" for the rest. It reads only through the owner API (`/v1/owner/supplies`), scoped to the properties they own like every owner route.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 2026-10-16 | Owners get a Damage page in their portal (sidebar and phone tab bar): what TruHost and the cleaners reported at their properties, with photos, the stay's dates and channel, and where the claim stands; read-only, through `/v1/owner/damage`. Guest names stay hidden from owners, as on bookings (spec A8). Damage and supply alert links now follow the recipient: admins open the admin pages, owners their portal (Damage page; Home for supplies), in email and from the bell.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-10-16 | The owner home's top card steps through months (‹ month ›, or pick one): a released month shows its statement (net, gross, TruPlan fee, expenses, adjustments, nights, change vs the month before); any other month is an estimate from the stays and expenses, labelled "estimated" with where it stands (in progress, booked so far, not released yet). It opens on the latest released month. Figures come from `/v1/owner/month`, never computed in the web app.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 2026-11-10 | Admin dashboard: while stays wait on a payout, "Where the revenue went" shows what's counted so far instead of a net that could only be negative because revenue isn't entered yet, and warns that owners would owe the difference only once every payout is in. Bars are empty with no gross. The management fee reads per property ("22% on 2 properties", any 0% property named as owner-managed), from each property's plan rate on the dashboard read. Needs attention shows one row per kind, from per-kind counts (at most ten of each listed); stays waiting on payout open one list to enter them all. Property cards without a photo show a drawn cabin in the hills; up to three across, or two and "View all". The sidebar groups admin pages under Money, Operations and People. "Add expense" and "Upload receipt" are one quick action (the expense form takes its receipt).                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2026-11-13 | The admin dashboard is about today: the full Supplies section becomes a compact card in the rail (summary, five most urgent, "See all"), and the month calendar gives way to a next-7-days timeline (a row per property, stays as bars in the property's colour, owner stays striped lavender, cleans marked); the month calendar stays on the Calendar page, which now repeats a stay's label at the start of each week it runs into. No orange anywhere: gold #D9AE3C for low or needing attention, the muted rose for empty, green for done, enforced by a test on the web app's source.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2026-11-15 | The admin dashboard's top card shows the month, the year to date or the year's trends. Year to date comes from a new admin read, `GET /dashboard/year?through=`: each month from January through the chosen one and the months together, summed from the reporting module's month figures with rates recombined from their parts (so the web app still computes no money). Trends is a bar chart by month of one figure at a time, with a table view.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-11-17 | Dashboard trends: Year to date cards letter their month bars, show each month's value on hover and the year's best month, and open the figure's trend in a dialog. Trends becomes a line chart that steps through months and back through earlier years (one `GET /dashboard/year` per year), leading with the chosen month, the month before it and the best month. No change vs the previous month is shown as a percentage, since the web app computes no money.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 2026-11-18 | My properties with one or two properties: each gets a wide feature card (a large photo beside its address, description, check-in, check-out and sleeps, layout, listing sites, and Open/Edit) instead of a lone grid card, with an "Add another property" banner under them for admins. Three or more keep the grid of photo cards.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 2026-11-18 | Welcome screen: with Sage as the guide, Sage waves hello as a 3D animation (`public/mascots/owl-wave.webm`, transparent, muted, played once inline). The drawn still owl is shown instead when motion is reduced (system or Settings), and if the video can't play, is slow to load, or would show without its transparency.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 2026-11-18 | Settings' "Your guide" shows the 3D Sage too: the guide picker waves hello with the animation (as on the welcome screen), and its Sage button shows the owl's last frame as a still (`public/mascots/owl-wave-still.webp`, transparent). That still also replaces the drawn Sage as the fallback when motion is reduced or the video can't play. Juniper and Pip, and Sage elsewhere (empty states, the tour, notices), stay drawn.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 2026-11-19 | Juniper waves hello in 3D too, like Sage: `public/mascots/juniper-wave.webm` (transparent, muted, played once inline) in the guide picker (welcome screen and Settings), with its last frame as a still (`juniper-wave-still.webp`) for reduced motion, as the fallback, and on Juniper's picker button. Guides with an animation are listed in `GUIDE_WAVES`; Pip stays drawn.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 2026-11-19 | Settings redesign: the profile banner (photo, name, role, email, with the person's guide at the end) heads every Settings section rather than only Profile, and the section nav sits in a card beside the section with a sage highlight that slides between sections (a pill row on phones, scrolled to the open section). Sections are a little wider.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 2026-11-19 | Pip (the chickadee) waves hello in 3D too: `public/mascots/chickadee-wave.webm` and its last-frame still `chickadee-wave-still.webp`, added to `GUIDE_WAVES`, so all three guides animate in the guide picker (welcome screen and Settings) and show their 3D still on the picker buttons and the Settings banner.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 2026-11-19 | Sign-in background is now a video: the guides by a campfire at a lake, `public/login/login-loop.mp4` (10 s, H.264, no audio, 0.9 MB, faststart) playing muted, looped and inline full screen with `object-fit: cover`, and its first frame `login-still.webp` as the poster. Reduced motion (system or Settings) shows only the still; the video pauses while the tab is hidden. On portrait screens the picture is framed on the guides, and the background becomes a band along the bottom so they show below the card rather than behind it (`lib/login-backdrop.ts`). Replaces the drawn night scene from `docs/design/Login.dc.html` (the card and the sidebar's mountain scene are unchanged).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 2026-11-19 | Sign-in background in 4K: the loop is now AV1 at 3840×2160 (`public/login/login-loop.webm`, SVT-AV1 CRF 30, 2.7 MB) listed first, with H.264 at 2560×1440 (`login-loop.mp4`, CRF 19, faststart, 4.0 MB) as the fallback; no audio in either. The browser plays the first it can decode. Replaces the 1080p loop, which looked soft when stretched on high-density screens. Poster, reduced-motion still, pausing when hidden and the portrait framing are unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 2026-11-19 | Sign-in background at 60 fps: a single H.264 MP4, `public/login/login-loop.mp4` (2560×1440, 60 fps, CRF 19, faststart, no audio, 4.8 MB), made from a new 60 fps 4K render with its last frame dropped (592 of 593) so the loop doesn't show a frame twice. The AV1 WebM is gone; the MP4 is the only source. Poster, reduced-motion still, pausing when hidden and the portrait framing are unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 2026-11-19 | Sign-in card is light frosted glass instead of the near-opaque panel from `docs/design/Login.dc.html`: about 40–60% white with a 22px blur, so the background's sky and sunset tint it. Fields and the Google button are translucent white, muted text and rules are a shade darker inside the card for contrast, and browser autofill keeps the pale glass rather than turning the fields blue. Near-opaque when the browser can't blur or the person prefers reduced transparency. Layout, sizes and the green button are unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 2026-11-19 | Sign-in card's icon is the new TruHost mark (a cream tile with the green monogram, `apps/web/src/assets/brand/login-mark.webp`, 256 px, 7 KB) instead of the drawn night-scene `LogoMark`. Only the login card changes; the sidebar logo keeps `LogoMark` for now.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 2026-11-19 | Favicon is the new TruHost mark (the cream tile with the green monogram, as on the sign-in card) instead of the night-scene drawing: `favicon.ico` and `favicon-32.png` (32 px), `favicon-192.png`, and `apple-touch-icon.png` (180 px on a solid cream square, since iOS rounds and fills corners itself). `favicon.svg` is gone.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 2026-11-19 | Sign-in page is plain white: the background video and its still are removed (`public/login/` is gone), with the TruHost mark and wordmark in the top-left corner (above the card on phones). The card is solid white with a light border and a soft shadow (no frosted glass), fields and the Google button are white with grey borders again, and the handwritten tagline is black. The first-paint screen for sign-in pages is white too.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2026-11-19 | Sign-in page: the card is frosted glass again (as in #178) with the subtle shadow and grey-bordered fields kept, and both TruHost marks (top-left and on the card) are the green monogram on a white tile with a thin black outline instead of the cream tile, so they don't blend into the white page.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 2026-11-20 | Sign-in page logos (top-left and on the card) are the new TruHost mark as an SVG, `apps/web/src/assets/brand/login-mark.svg`: the cream and light green monogram on a dark green (#1E4A40) rounded tile. It replaces `login-mark.webp`, and the white tile with a black outline goes, since the dark tile stands out on white by itself. The favicon is unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 2026-11-20 | Sign-in page logos are the supplied PNG of the same mark (cream and light green monogram on the dark green tile), as a 256 px WebP, `apps/web/src/assets/brand/login-mark.webp` (6 KB), in place of `login-mark.svg`. Same look and sizes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 2026-11-24 | Sign-in tagline ("Better stays. Higher returns.") is set in the heading serif's italic (Source Serif 4, 21px, soft charcoal) and level, instead of tilted Caveat handwriting. The italic is loaded from the already-installed font package (`opsz-italic.css`); the sidebar's handwritten tagline is unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 2026-11-24 | Sign-in tagline is back in Caveat handwriting (30px, black), now set level instead of tilted; the serif italic from earlier today (and its font import) is gone.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 2026-11-24 | Sign-in page's top-left wordmark is the supplied SVG (`apps/web/src/assets/brand/truhost-wordmark-light.svg`: "Tru" in #1E4A40, "Host" in #7FB592), 22px tall (20px on phones), in place of the typed "TruHost"; its alt text is "TruHost".                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2026-11-24 | Portal sidebar (and the portal loading screen) shows the supplied dark-background wordmark SVG (`apps/web/src/assets/brand/truhost-wordmark-dark.svg`: "Tru" in cream #F7F4EC, "Host" in #7FB592), 24px tall, in place of the typed "TruHost" (cream and gold); alt text "TruHost". The mark and the "Vacation rental management" line are unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-11-24 | Portal sidebar (and the portal loading screen) icon is the supplied TruHost mark SVG (`apps/web/src/assets/brand/truhost-mark.svg`: a cream #F6F3EC tile with the green leaf monogram), 44px with the same soft drop shadow, in place of the drawn night-scene `LogoMark`, which is removed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 2026-11-24 | Portal sidebar mark (`truhost-mark.svg`) is now on a white tile (#FFFFFF) instead of cream (#F6F3EC), from the supplied SVG; the monogram is unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 2026-11-24 | Palette is sky blue (#7CC8FF) instead of green. Sidebar and tab bar are navy (#102A44, hover #173350, active #23415F) with #7CC8FF section labels; primary buttons are #1F78BD (hover #1A66A2, white text about 4.7:1); the `sage-*` tokens are now `sky-*` (tint #DFF1FF, deep #134A73, mid #2B8BD0, light #7CC8FF) and the `sage` pill tone is `sky`; the `blue-*` pair is a slate blue (#E3E8EF / #2C3A4E / #5B6F8A / #9FB0C6) so it reads apart from sky (Vrbo vs Direct, scheduled vs complete); focus rings use sky. Also blue: the sign-in button and links, the sidebar night scene and loading screens (retinted navy), KPI and trend chart greens, the address map pin, the sage-tinted UI icons (`assets/icons`), Clerk, and the statement PDF and emails (navy header, blue buttons). Unchanged by choice: the logos (still green), nature in illustrations, the guide mascots, and Google’s logo.                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 2026-11-24 | Sidebar section headers (Money, Operations, People) are in Outfit (`@fontsource-variable/outfit`, `font-section`), semibold 15px in sentence case and the sky accent, instead of 11px Hanken bold tracked capitals, so they stand out from the items.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-11-24 | Sidebar night scene is a looping video (`public/media/nav-scene.mp4`, poster `nav-scene-poster.webp`, served at `/media/…`) instead of the animated SVG: muted, autoplaying, paused while the tab is hidden, and only the still poster under reduced motion; it still fades in from the sidebar at the top and into the foot at the bottom. The loading screen uses the same scene.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 2026-11-24 | Custom icons are the v3 monoline set (`src/assets/icons`, 24×24 UI icons and 64×64 empty states, `currentColor`), drawn inline so they take CSS colour: navy `#0D3A5C` (`--color-icon`) by default, the danger colour (`danger-mid`) for the damage alert and an empty supply, and UI icons shown at 20–24px with no circle or tile behind them; empty states at 96px (112px on the not-available page). Time off and the not-available page show their icon the way the empty states are drawn (1.6× in a faint dashed ring). The active nav item's icon is sky `#7CC8FF`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2026-11-24 | The guides (Sage, Juniper, Pip) are the 3D figures everywhere: page empty states, milestones, the tour, the owner home, help and Settings show the still from their waving-hello animation (`public/mascots`), and the picker plays the wave. The drawn guides and their poses (pointing, celebrating, thinking, sleeping) and animations are removed; EmptyState no longer takes a `mood`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2026-11-24 | Calendar: clicking a stay opens its details first (channel, property, dates, nights, guests, confirmation code, notes and, for a guest stay, payout, cleaning fee, owner gross and per night), with a Details / Edit switch to the booking form. The management fee and net stay on the month's statement. The Bookings page and dashboard still open the form directly.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 2026-11-25 | Sign-in restyled after a clean single-column login (departs from docs/design/Login.dc.html): no glass card, the TruHost logo centred above one narrow column, pill-shaped fields, a flat blue pill "Sign in", then "or" and Continue with Google as a soft grey pill, and the invite-only note under a hairline. The sign-in step has no visible title ("Welcome back" removed; a screen-reader heading remains) and the corner logo and handwritten tagline are gone. The other steps and account-state pages (reset, codes, no access) use the same column with their title.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 2026-11-26 | Sign-in logos recoloured to the app palette with the supplied SVGs: the mark (`apps/web/src/assets/brand/login-mark.svg`) is a navy (#0D3A5C) rounded tile with the monogram in light blue (#7CC8FF) and white, replacing the green `login-mark.webp`; the wordmark (`truhost-wordmark-light.svg`) is "tru" in navy and "host" in light blue instead of the greens. Same shapes and sizes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 2026-11-26 | Favicon matches the new sign-in mark (navy #0D3A5C tile, light blue and white monogram, from `login-mark.svg`) instead of the cream and green tile: `favicon.ico` and `favicon-32.png` (32 px), `favicon-192.png`, and `apple-touch-icon.png` (180 px on a solid navy square, since iOS rounds the corners itself).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 2026-11-28 | Sidebar night scene shows whenever there are at least 56 px under the nav (was 220 px), as a shorter strip on shorter windows, so it appears on ordinary 1080p screens; the clip's crop sits a little below centre (40% 70%) so a short strip keeps the cabin and lake. Taller windows look the same.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-12-01 | Primary buttons (Button's primary variant, links styled with it, and the cleaner's "Start clean") are see-through with a blue (#1f78bd) border and blue text instead of solid blue. On hover a solid blue fill sweeps in from the left and the label turns white (on touch, while pressed). Secondary, quiet and danger buttons and the sign-in page's buttons are unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 2026-12-01 | Primary buttons are white (not see-through) with the blue border and blue text, and on hover fade to solid blue with white text instead of the fill sweeping in; no shadow and no press-down movement.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 2026-12-01 | Primary button hover: rises 2px as it fades to blue, and the label switches from blue to white in one step partway through the fade (instead of fading too), so it never passes through the fill's colour and flashes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 2026-12-01 | Portal sidebar (and the portal loading screen) uses the sign-in page's brand: the mark is `login-mark.svg` (navy #0D3A5C tile, light-blue and white monogram), replacing `truhost-mark.svg` (white tile, green monogram), which is removed; the dark-background wordmark `truhost-wordmark-dark.svg` is recoloured to "Tru" white #FFFFFF and "Host" light blue #7CC8FF (was cream and green). Sizes, shadow and the "Vacation rental management" line are unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-12-01 | Sign-in page logo is the supplied combined SVG (`apps/web/src/assets/brand/truhost-logo-day.svg`: a house mark with two dots and the "TruHost" wordmark, navy #0D3A5C and light blue #7CC8FF with a darker extruded edge), one image 56px tall (48px on phones), alt "TruHost", replacing the separate navy tile mark and `truhost-wordmark-light.svg` (removed). The portal sidebar and favicon still use `login-mark.svg`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 2026-12-01 | Sign-in logo replaced with the supplied revision of `truhost-logo-day.svg`: a smaller house mark beside "TruHost" (no light-blue swoosh), same colours and extruded edge; 48px tall (40px on phones), so it stays about the same width as before.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 2026-12-02 | Portal sidebar (and the portal loading screen) logo is the supplied night SVG (`apps/web/src/assets/brand/truhost-logo-night.svg`: the house mark and "TruHost" in white and light blue #7CC8FF, with an extruded edge), one image 44px tall, alt "TruHost", with the "Vacation rental management" line on one row beneath it. It replaces the navy tile mark and the separate dark wordmark; `login-mark.svg` and `truhost-wordmark-dark.svg` are removed (the favicon PNGs in `public/` are unchanged).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 2026-12-02 | Favicon is the supplied night house emblem (white, with its light-blue extruded edge) centred on the navy #0D3A5C rounded tile, at about 62% of the tile, instead of the navy tile monogram: `favicon.ico` and `favicon-32.png` (32 px), `favicon-192.png` (rounded, transparent corners) and `apple-touch-icon.png` (180 px, square, solid navy; iOS rounds it). The emblem is white on transparent, so it needs the tile to show on light tab bars.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-12-02 | 3D "toy" icons (31 full-colour pictures from Flora, processed into `apps/web/src/assets/icons/<folder>/<name>@1x                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | 2x  | 3x.webp`, beside the v3 SVG of the same name; `components/ui/toy-icon.tsx`, `lib/toy-icons.ts`, `.toy-icon`in styles.css): the 9 empty-state illustrations (96px, no tile, spring in then float); room tiles in the read-only Rooms card (44px on a white tile) and the admin Rooms editor's list (36px); the cleaner checklist's room headers in the before/after photo steps and "What was done" (36px; above the name in narrow cells). Hover lift and tilt, and the empty-state motion, are off under reduced motion. The admin Rooms editor's quick-setup counters and type pills use the v3 room line icons instead of Lucide, so rooms look the same everywhere; the v3 line icons stay for everything small, inline, tinted or on navy.`GET /v1/cleans/:id`rooms now include`type`(RoomType), for the checklist pictures. Expense category toy icons are in the set but not yet placed. New dev preview`/dev/clean`. |
| 2026-12-02 | "Full calendar" on the admin dashboard (Next 7 days and Coming up) waits, briefly, for the calendar's data and page code before opening it, so the cross-fade lands on the finished calendar instead of on placeholders that fill in a moment later. It waits at most 600 ms (then opens anyway and fills in), shows a progress cursor meanwhile, and leaves new-tab clicks to the browser. Hover and focus still start the loading early.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 2026-12-02 | Year figures and trends start when the properties do: `GET /v1/dashboard/year` returns `since` (the earliest, across the properties in scope, of the day each was added, in its time zone, and its first confirmed booking or unvoided expense, so history entered afterwards still shows) and leaves out the months before it, from `months` and from `totals` (so year-to-date occupancy isn't diluted by months the property wasn't managed); a span wholly before it has no months. The dashboard's trend chart starts its axis at that month, doesn't step back to earlier years, and the Year to date label starts there ("Jul – Dec 2026").                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 2026-12-02 | Trend chart line is a smooth monotone curve (`apps/web/src/lib/curves.ts`: it passes through every month and never swings past one, so it never dips below $0) instead of straight segments, with no dots at rest; the chosen month keeps its hairline. Hovering or focusing a month shows one ringed marker on the curve with its figure above it, and the marker, tooltip and hover hairline glide from month to month and fade in and out (200 ms; instant under reduced motion). The tooltip slides its anchor with the month so it never runs off the chart.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 2026-12-02 | Segmented switches (`PillTabs`: the trend chart's figures, This month / Year to date / Trends, Coming up's sort, the booking dialog's view) are one look: a grey track with the chosen option marked by a white pill with a blue border and blue label (no fill), which slides along the track to the new choice. The trend figures were separate pills with a solid blue fill that slid hidden behind the grey pills (so the change read as a jump); they're now a switch like the others. A track too wide for the screen scrolls sideways, without a scrollbar, and keeps the chosen option in view.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 2026-12-03 | Primary button hover: fills with a faded blue (`--color-primary-tint`, #e9f2f8) and keeps its blue label, like the danger button in blue, instead of turning solid blue with a white label; it lifts 1px (not 2px) with a gentler, slightly longer ease. Pressed, the fill deepens a little (#d7e7f3) and it settles back.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 2026-12-03 | Supply cards (a property's supplies for cleaners, owners and admins, and the restock list) are white cards with a soft border and shadow, a strip down the left edge in amber (running low) or rose (out) instead of a tinted background, and keep their own height in a row. The level buttons are one sliding switch (white pill with a blue border, rose for Empty); Restocked is a primary button. Level bars are taller on cards, with a small tick under the bar at the restock point; a new level flows across the quarter segments in turn and eases to a stop while the colour fades, and a tapped level shows on the bar at once. On the restock list, Restocked fills the bar to full, then the card fades off.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 2026-12-03 | Supply area headings (a property's supplies and the restock list) use the 3D icons at the same 20px size: the bathroom, kitchen and laundry room icons, the spray bottle (cleaning supplies) for Cleaning and the open box for Other, instead of the line icons.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 2026-12-03 | Property Details card (admin property page): the description as a lead line, then the details as tiles (an icon, a small caps label, the value) in three titled groups: The property (address, layout, check-in / out), Listings & licences, and Cleaning (fee and cleaner pay, admins only). Two tiles across on a wide card, the address and listings spanning both. Edit details is a primary button.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 2026-12-03 | Admin property page: the Cover photo and Details cards always end level side by side. The cover photo (or its illustrated scene) is at least 16:9 and grows to fill the row's height, cropped rather than stretched, however much Details holds; stacked on narrow screens as before.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-12-03 | Property Details tiles use the 3D icons on small white tiles instead of line icons: front door (address), bed (layout), hourglass (check-in / out), router (listings), check badge (BC STR registration), stamped certificate (business licence), spray bottle (cleaning fee), wallet (cleaner pay).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 2026-12-03 | Property Details tiles use their own 3D icons (`assets/icons/details/`): map pin (address), floor plan (layout), clock with key (check-in / out), laptop (listings), ID card (BC STR registration), framed certificate (business licence), cleaning caddy (cleaning fee), coins and wallet (cleaner pay). The fetch and processing scripts live in `design/icons-3d/`; its `raw/` downloads are not committed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 2026-12-03 | Notification bell: supply alerts (running low, run out) show 3D icons (`checklist/supply-alert-low` and `-out`, a bottle with an amber ! or a red ×) at 32px on a small white tile. Other notification kinds keep their line icons, centred in a column as wide as the tile so titles line up.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 2026-12-03 | Notification bell: each notification leads with its property's name (a tinted chip with a pin), and the line under the title no longer repeats it. Opening a supply alert goes to that property's supplies (admins: the property page; owners: Home, switched to that property if narrowed to another, the list opened past "Show all" if needed) with a cross-fade, then the item glides to the middle of the screen and is ringed and tinted, rippling, for about 2.6s (`lib/spotlight.ts`; an unclaimed request lapses after 10s).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-12-03 | Owner property page, month figures: the "Net to you" headline tile is white with a blue (#1f78bd) border instead of a soft blue fill; its dark-blue text is unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 2026-12-03 | Owner property page, "Where it went": a white card instead of grey. Each line shows its 3D icon on a small white tile (gross: piggy bank, `empty-states/revenue`; management fee: coins and wallet, `details/cleaner-pay`, or the front door, `rooms/entry`, on an own property; expenses: receipt, `empty-states/no-receipts`) in place of the line icons, and a dot in its colour on the bar. Each deduction's share reads "N% of gross" under its amount, on phones too. "Net to you" sits in a blue-bordered white box, like the headline tile. The shared `StatementLine` (statements, dashboard) is unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 2026-12-03 | Owner property page sidebar: the Management fee card shows its 3D icon on a small tile (coins and wallet, `details/cleaner-pay`; the front door, `rooms/entry`, on an own property) instead of the line icons. The Details card uses the same 3D-icon tiles as the admin Details card: the address (with Open in Maps) and check-in / out show up front, and "Show all details" opens the rest (description, layout, listings, BC STR registration, business licence, and cleaning fee and cleaner pay when the API sends them, which it does to admins only).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 2026-12-03 | Owner property page, "Where it went": expenses are rose (#c2477a) instead of brown, on the bar and on the Expenses line's dot.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 2026-12-03 | Admin and owner month calendars: stay bars are soft pills. Their ends are fully rounded (square and open where a bar carries on into another week), with a sheen (lighter top, a touch deeper along the bottom) and a soft shadow in the bar's own colour. Clickable bars lift 1px on hover (not with reduced motion). The legend swatches are rounded to match. Colours are unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 2026-12-03 | Calendar key: each swatch is a little stay bar, with the same fill, outline, sheen and coloured shadow as the bars on the calendar.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 2026-12-03 | The clean-to-schedule mark is the 3D sparkles (`status/clean`) on a small white tile instead of the gold line sparkle: 28px on the month calendar's day cells, 16px on the dashboard's next-7-days timeline (its strip under the bars grows from 18px to 26px) and in the calendar and timeline keys.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-12-03 | Admin calendar, "Arrivals and Departures" (capital D): a check-in is marked with a little stay bar in its channel's colour (as on the calendar and its key), a check-out and clean with the 3D clean mark. Across several properties, each item names its property in a tinted chip with a pin, and an "All properties" dropdown in the card's header narrows the list (only the list, not the calendar or month figures) to one property.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 2026-12-03 | Arrivals and Departures: each item leads with its property's name in bold (no chip), then "Check-in" in green (new token `green-deep`, #1d7a4f, used by no channel) or "Check-out and clean" in the primary blue, then the detail. A glossy dot in the stay's channel colour (the calendar bars' fill, outline, sheen and shadow) sits beside the first line for check-ins and check-outs alike; the clean mark is no longer used here.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 2026-12-03 | KPI charts show what each segment is on hover: Nights booked (the date, and booked, open, "N of M properties booked" or not available), Check-ins and Cleans to schedule (the date and each stay, with its property across several), and Gross revenue / Guest stays (the stay's dates, its property across several, and its gross this month). The dashboard read's `kpis.grossByStayCents` becomes `kpis.grossByStay` (`propertyId`, `checkInDate`, `checkOutDate`, `grossCents`), so a segment can name its stay.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 2026-12-03 | Month calendar grid, refined (stay bars unchanged): weekdays in bold tracked caps on white, day numbers in a light circle (today solid blue; days gone by on the full page quieter, without one), days outside the month softly hatched, and each clean a compact white chip (20px 3D sparkles, "Clean" in the primary blue) instead of a 28px tile with gold text.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 2026-12-03 | Admin calendar: a day with its night free at any property in scope is a button. It tints on hover with a "+ Add" hint, and clicking it opens Add booking with that check-in date and a property free that night (the API still refuses overlaps). Fully booked days don't respond. A day guests leave that morning shows a faint blue wash over its free afternoon half, which lights up on hover with "+ Check-in". Owners' calendars have no day buttons.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2026-12-03 | Admin calendar: beside the calendar (wide screens), Arrivals and Departures is exactly as tall as the calendar's card, never taller (at least 28rem). Its list scrolls inside, fading out along the bottom, and still opens at today. On narrower screens it stacks below and shows in full, as before.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 2026-12-03 | Admin Expenses page restyled to match Bookings: month stepper in the header, a summary row (owner expenses from the dashboard read, receipts in with a bar, how many expenses by payer with their category icons), quick filters with counts (Missing receipt, Owner-borne, TruHost cost, Voided), and rows with the date leaf, the category's 3D icon, a Paid by pill, receipt chips and a rose Missing receipt pill. Voided rows show their reason. A `/dev/expenses` preview shows it on fixtures.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-12-03 | Expenses filters use the dashboard's sliding switch (`PillTabs`, which now takes optional counts) instead of filter pills. The list's rows fade in and its height glides when the filter changes, and its columns have set widths so they don't shift (when the table has room).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 2026-12-03 | Expenses table always uses fixed column widths (set widths for the short columns, shares for Property and Receipt, Expense takes the rest, with a minimum width below which it scrolls sideways), so switching filters never moves the headers at any screen width.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 2026-12-03 | Expenses filters no longer rebuild the list on a switch: rows already showing stay still, and only rows that newly appear fade in (opacity only, no rise).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 2026-12-04 | Dashboard: Damage reports moved from the main column to the end of the right rail. On a wide screen it fills the rail down to the bottom of Next 7 days (minimum height 26rem), and its list of every open report scrolls inside it. Reports can be sorted by newest, claim deadline (open windows soonest first), severity, or property (across several properties), remembered in this browser; each report shows its severity. `/dev/dashboard?damage=many` previews the overflow.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-12-04 | Dashboard Next 7 days restyled to match the month calendar: glossy property dots, stay bars as soft raised pills (outlined a shade darker, a shadow in their colour, a sheen; square where a stay runs past the week), day numbers in light circles with today solid blue, mini-pill key swatches, and a quiet "Free all week" in a row with nothing booked. The sheen is shared from `lib/styles.ts`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 2026-12-04 | Dashboard Damage reports always ends level with Next 7 days on a wide screen: its minimum height drops from 26rem to a 15rem floor (only for when the rail above already reaches past Next 7 days). With nothing open, the illustration and then the explanation give way when the card is short (a CSS container height query, `.damage-empty`). `/dev/dashboard?damage=none` previews it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2026-12-04 | Dashboard Year to date: the month bars under each figure are drawn like the calendar's stay pills: a light tint of the figure's colour, outlined a shade darker, a soft shadow in the colour, the shared sheen and rounded corners (6px minimum height, so the smallest stays a pill). Hovering lifts a bar. Months with nothing stay a thin grey line.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 2026-12-04 | Dashboard figure colours (Year to date bars and the Trends line): gross revenue green (#2E9E6A), nights booked the blue gross had (#2B8BD0), avg. nightly earnings a darker green (#1D7A4F, the green-deep token).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 2026-12-04 | Property colours: a new palette of clear mid-tone hues (no browns, no near-black: blue-deep and lavender-deep read as black), assigned in creation order (ids are UUIDv7) so a new property takes the next colour and the rest keep theirs; past the palette, colours are generated (golden-angle hues outside orange and brown, mid lightness), never repeating. Used everywhere properties have colours (Next 7 days, the cleaner's schedule). Stays waiting on payout: each stay edged and faintly tinted in its property's colour with its glossy dot, and a sort (check-in, property, channel). `/dev/payouts` previews it (`?many=1`: 14 properties, past the palette).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 2026-12-04 | Dashboard Trends chart: no vertical hairlines (chosen or hovered month). The chosen month has a dot on the line, ringed white with a soft shadow in the line's colour, gliding to each month as it's chosen (stepper, click or arrow keys); hovering another month shows a smaller dot and its figure.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 2026-12-07 | Admin Damage page: reports are photo cards in a grid, four across and three deep on a wide screen (three, two, then one across as it narrows), in place of the rows. Each card has the cover photo with the photo count, the status and severity pills, the title, property and room, when it was found and the stay, and a foot line (days left to claim, or "Waiting on the outcome", "Closed", "No claim deadline", "No stay linked"). More than twelve are split into pages with a pager under the grid ("Showing 1–12 of 30"; previous, page numbers, next); the filter resets to page 1, and turning the page brings the top of the grid back into view. Cards that stay through a filter change keep their place (only new ones fade in). Paging is in the browser: the page already loads every report for the tiles and filter counts. The property pages' damage card and the owner Damage page keep the rows. `/dev/damage?many=1` previews thirty reports.                                                                                                                                                                                                                                                                                                                                                                |
| 2026-12-07 | Damage report dialog (admin, cleaner and owner): the dialog's title is the property ("Damage report · found Dec 7" under it). What's damaged moved below the photos and "Add photos", under a "What's Damaged" heading, and the description has a "Description" heading. Every heading in the dialog is bold ink in Title Case ("Found On", "The Stay", "Reported By", "Estimated Cost", "Claim Reference", "How It Ended"; the progress step "Claim Filed"). Status and severity are outlined pills: no dot, the tone in the border and the label (`Pill outline`, used only here). The admin's "Next Step" card is white with a primary-blue border in place of the grey fill. Pills elsewhere and the Report damage form are unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 2026-12-07 | Damage report dialog: the status and severity pills sit beside the property name in the dialog's header (`Dialog titleAside`; not part of the dialog's accessible name), and the dialog is laid out to fit a 1080p screen without scrolling (a reported report with three photos: 842px tall, from 1181px). Photos are 96px tiles in a wrapping row with "Add photos" as the last, dashed tile; the facts are three across (Found On, Where, Estimated Cost; The Stay, Reported By); spacing is tighter. In the Next Step card, "Acknowledge" sits on the heading's row and the two hint lines became placeholders. Shorter screens and phones still scroll inside the dialog.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 2026-12-07 | Admin Damage page: the cards' status and severity pills are outlined (no dot, the tone in the border and label), as in the report dialog. The Show filter is the sliding switch used on the dashboard and Expenses (`PillTabs`: a white pill with a blue border gliding along a grey track) in place of the blue-filled filter pills; `FilterPills` had no other use and is removed. The dashboard's damage panel keeps its dot pills.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 2026-12-07 | Pills, in every portal: no dot. Each pill is outlined (1.5px) in the colour its dot had, with the label in the tone's deep shade, on white; this is now `Pill`'s only look (the `outline` prop is gone). Dark ("Out") stays solid, outlined in gold. On the deep blue (`glass`) the outline is the tone's light shade. A pill with an icon keeps the icon. A live pill (`pulse`, a clean in progress) sends a slow ring out from its outline instead of from the dot; still off under reduced motion. Plain labels with no tone (a property's features, a stay's property; `plain`, was `dot={false}`) keep the grey hairline.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 2026-12-07 | Admin Bookings page, the list: the filter is the sliding switch used on the dashboard, Expenses and Damage (`PillTabs`, with counts; empty filters still left out) in place of the blue-filled chips, the list's height glides, and rows that stay keep their place while new ones fade in. The table has a fixed layout (Dates, the three money columns, Status and the actions have set widths; Guest and Property split the rest evenly), so columns never move between filters. A stay with no payout yet shows "Waiting on payout" and one "Add payout" button (the bordered primary button) across the three money columns, in place of a text link and two dashes, and no longer repeats it as a "Payout pending" pill; that pill is kept for a payout that is in without its cleaning fee. An owner stay, a block, or a stay cancelled before any payout says "No payout" there. The property has its colour bead and a bold name; dates, guest and owner gross are bold. A guest with no name (a calendar feed) gets a person icon in place of "?". Money still comes from the API.                                                                                                                                                                                                                                          |
| 2026-12-07 | Admin Bookings list, second pass. Hairlines between rows run straight to both ends (in every table: `Tr interactive` rounds a row's ends only while it is highlighted). Hovering or focusing a booking draws a rounded box round the row in its property's colour, with no fill (`Tr outline`, styles.css `.row-outline`), in place of the grey highlight. A Platform column holds the booking-site pill, which no longer sits under the guest's name. The three money columns are centred under their headings; a stay with no payout has the "Add payout" button and "Waiting on payout" under Payout, with a dash under the other two, and "No payout" sits under Payout too. Status is a stage bar like the supplies' level bar: three pill segments that fill as the stay moves on (Upcoming one, slate; In house two, sky; Checked out three, green), under the stage's name; a cancelled stay has three dashed, empty segments. The "Payout pending" pill (payout in, cleaning fee not) sits under the bar.                                                                                                                                                                                                                                                                                                                    |
| 2026-12-07 | Admin Bookings list, column widths. On a wide screen the spare width used to go to Guest and Property alone, which pushed Platform, Property and Payout to the right and left Payout, Cleaning fee and Owner gross packed together. The list now shares out the width beyond its minimum: 14% each to Payout, Cleaning fee and Owner gross, 10% each to Status and Guest, 6% to Platform, and the rest to Property (to Guest when one property is in view). The share is measured against the list's own width (a local `@container`), so it stops growing where the page content is capped. Below the minimum (76rem with the Property column, 66rem without) the widths are as before and the table scrolls sideways. No change to what the list shows.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 2026-12-07 | Admin Bookings list, property photo. The Property column shows each property's cover photo in a small circle (the card-sized rendition, from the properties list's signed link) in place of the colour bead, ringed in the property's colour so it still matches the row's hover box. A property with no cover photo shows its initials on a tint of that colour (`components/ui/property-photo.tsx`). The photo is decorative: the property's name sits beside it. The list's minimum width with the Property column goes from 76rem to 77.75rem to make room. The colour bead stays on the dashboard's week timeline and payouts dialog.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 2026-12-07 | Admin Bookings list, property picture without a photo. The circle beside a property's name is always a picture of the property: its cover photo, or with none uploaded the illustrated scene that stands in for it on the property cards (`PropertyScene`), in place of the property's initials. The scene is picked by the property's place in the properties list, as on the Properties page, so a property shows the same stand-in in both places.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-12-07 | Time off pages. The admin page's filter (Waiting, Approved coming up, All) is the sliding switch the dashboard, Expenses, Damage and Bookings use, with Waiting's count in a badge; the switch and the requests sit in one white card whose height glides when the view changes. The empty state on the admin and cleaner pages is a 3D picture of its own, a beach umbrella over a deck chair (`empty-states/time-off`, `TimeOffIllustration`; from Flora, source in `design/icons-3d/fetch_time_off.sh`), on a white card, in place of the line calendar in a dashed ring. That makes 43 toy icons, 10 of them empty states.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 2026-12-07 | Titles are in Title Case in every portal ("Coming Up", "Where the Revenue Went", "Time Off"): page titles, card and section headings, dialog titles (questions too: "Cancel This Booking?"), stat tile titles ("Gross Revenue", "Avg. Nightly Earnings"), the sign-in cards, the tour's step titles, the clean checklist's step titles (`CLEAN_STEP_LABELS` in shared, so the API's "Finish “Stock Count” first." matches) and the navigation labels that name a page ("Time Off", "My Properties"). Small words (a, the, and, of, to, on, by, for) stay lower case inside a title; a hyphenated word capitalises its second part unless it is one of those ("Two-Step", "Sign-in"). Left in sentence case because they are sentences or labels, not titles: empty-state lines, notices and error messages, the cleaner's daily headline, table column headings, form and fact labels, buttons, filters, and the Needs attention rows (a lone row's title comes from the API).                                                                                                                                                                                                                                                                                                                                                        |
| 2026-12-07 | Dashboard, Next 7 Days: each property's row shows its picture in a circle beside its name (`PropertyPhoto`, as in the Bookings list) in place of the colour bead: the cover photo, or with none the stand-in scene from its property card. The circle is ringed in the property's colour, which its stay bars still use. The name column is 13rem wide (was 11rem) to keep the same room for the name. The colour bead stays in the payouts dialog.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 2026-12-07 | Plans page (admin) reworked. A card per plan in place of the table: name, what it covers, the rate, a "Rate locked" pill, and the properties on the plan now (their pictures and names, each a link to the property), most-used plan first. `GET /plans` returns those properties (`properties: { id, name }[]`, open plan period, archived properties left out). "New plan" is a button in the page header that opens a dialog, in place of the always-open form. Plans can now be edited (name and description; the rate too until a property has used the plan, after which the fee is shown but disabled) and archived, with a confirmation that says how many properties are on it and that it can’t be undone; both routes already existed. The built-in Own property plan has no Archive. Archived plans sit in their own group below, without actions.                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 2026-12-07 | Plans can be turned off and back on. Each plan card has an On/Off switch in place of the Archive button and its confirmation; off is the plan archived (it can’t be chosen for a property, and properties on it stay on it), and `POST /plans/:id/unarchive` (new, audited as `plan.unarchive`) turns it back on. The built-in Own property plan has no switch. Off plans stay in the same list, dimmed, with "Off since <date>", and can still be edited; the separate Archived group is gone. Cards are ordered by properties on the plan, then name, so a card doesn’t move when its switch is flipped.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 2026-12-08 | Statements page (admin), By Property: a table with a labelled column each (Property, Status, To do, Progress, Nights, Gross, Net to owner, and the action) in place of the free-form rows, so figures line up down the card. Progress (the status again, as the Draft / Finalized / Released steps) only shows where the card has room. A card too narrow for the columns stacks each row instead (name; status and what’s to do; net and the action; nights and gross). The Month Progress card sits beside the list only where the columns still fit, else below it. Each row starts with a 3D statement icon (`notices/monthly-statement`, a page with a bar chart) in place of the line icon (from Flora, source in `design/icons-3d/fetch_statement.sh`; 44 toy icons now); a released statement’s "Paid <date>" carries a tick.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-12-08 | Statements page (admin), By Property: the status pill is centred in the Status column, under a centred heading. Stacked (a narrow card), it still starts the line under the name.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 2026-12-08 | Statements page (admin), Month Progress: the four count cards (Not started, Draft, Finalized, Released) are white, outlined in the colour of their dots. Up Next uses 3D icons already in the set in place of the line icons in grey circles (start drafts: the statement page; fix issues: wrench and screwdriver; payouts not entered: hourglass; review and finalize: stamped certificate; release payouts: coins and wallet; all paid out: the tick badge), at 36px, with more room under the heading and between the steps.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 2026-12-08 | Statements page (admin), By Property: each row starts with the property's picture in a circle (`PropertyPhoto`, as in the Bookings list and Next 7 Days) in place of the 3D statement icon, which stays under Up Next. A sliding switch above the table narrows the list to one status (All, Not started, Draft, Finalized, Released, each with its count); a status with no statements says so. More than 8 properties (`STATEMENTS_PAGE_SIZE`) are split into pages, with "Showing 1–8 of 14" and the pager under the table; changing the filter or the month goes back to the first page. Filtering and paging are done in the browser on what `GET /statements` returned; the month's totals always cover every property.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 2026-12-08 | Properties page (admin): a filter and more on the page. A switch (Active, Booked tonight, Free tonight, Archived, each with its count) and a search box (name, address or city) replace the "Show archived" button; a filter with no matches says so and offers "Clear filters". Four tiles above the list: Properties (with the number of cities and archived), Booked Tonight, Check-Ins, Next 7 Days and Check-Outs, Next 7 Days (each naming the next one). Each card gains a facts footer under its figures: layout (bedrooms, baths, sleeps), who is in tonight and until when or the next check-in, the plan and its rate, and where it is listed; archived cards show the layout and the date archived. The grid is three across on a laptop and four on a wide screen. Web only: the page reads the existing properties, dashboard, bookings (today to a year ahead) and plans endpoints; "tonight" uses the API's `today`, a block is neither booked nor free, and no money is computed in the client. Preview at `/dev/admin-properties`.                                                                                                                                                                                                                                                                                  |
| 2026-12-08 | Properties page (admin): a property can be deleted from its card. A **Delete** button sits beside Edit on the photo (shown on hover or keyboard focus with a pointer, always on a touch screen) and opens the same dialog as the property's own page: it asks `GET /properties/:id/deletion` first, a property with no bookings, expenses, receipts, damage reports or statements is deleted once its name is typed, and any other is told why and offered **Archive instead**, which archives it from the list. The rule is unchanged (records with money or evidence are never hard-deleted) and the API is untouched. The archive confirmation is now one component (`ArchivePropertyDialog`) shared with the property's page; archiving also refreshes the dashboard figures.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 2026-12-08 | Delete for what can be added, following the property rule (delete only what nothing depends on; anything with money or evidence is kept). New: `DELETE /plans/:id` (a plan never assigned; one that has been is turned off instead), `DELETE /statements/:id` (a draft with no adjustments; the month is back to not started) and `DELETE /damage-reports/:id` (an unsent report, by its reporter or an admin: it leaves every list, while the row and its photos stay, marked `DamageReport.discardedAt`, since reports and photos are never removed). In the app: Delete on each plan card (not the built-in one), Delete draft on a draft statement, Delete draft on an unsent damage report (admin and cleaner), and a remove button on each receipt in the Expenses list, which voids it with a reason (`POST /receipts/:id/void`, which had no screen). Unchanged, because they could already be removed and their records are kept: bookings (cancel), expenses and adjustments (void), rooms (delete), supplies (stop tracking), access (remove), invites (revoke), people (deactivate), time off (cancel). Clean and damage photos stay immutable.                                                                                                                                                                           |
| 2026-12-08 | A resolved damage report can be deleted, by an admin. `DELETE /damage-reports/:id` now takes a RESOLVED report as well as an unsent one; a report that is sent but not resolved is refused (409 `DAMAGE_REPORT_NOT_RESOLVED`), so an open claim can't be lost. As for drafts, it is not erased: the report leaves every list (Damage page, property card, clean checklist, owner portal) and its photos stop being served to owners and cleaners, while the row and photos stay on file, marked `discardedAt` (CHECK now allows DRAFT or RESOLVED; reports and photos are still never removed). In the app, a resolved report's dialog has **Delete report** for admins, which says what it means before asking to confirm.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2026-12-08 | Supplies page (admin): the three count cards (Out, Running Low, Low Soon) show what each mark on their strip stands for when it is hovered, with the dark tip the dashboard's strips use: the item's name, its property, how much is left against its restock point ("¼ left · restock at 25%") and when it was last checked. With more items than the strip's 24 marks, the last mark stands for the rest and names up to five of them. Empty marks have no tip. The strips stay decorative for screen readers; the list below carries the same items.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 2026-12-08 | Notifications dropdown: each notification's property is its name in bold, as plain text, in place of the blue pill with a pin icon. It stays the first line of the notification.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 2026-12-08 | Dashboard, the lone property's card: its details (address, layout, stay times, listings, management plan, registration) now have the 3D icons on small white tiles in place of grey line icons — the same pictures as the property page's Details card, with the plan using the one on the owner's Management Fee card. Its three figures gain icons too (occupancy a bed, nights booked a calendar, gross the piggy bank): above the label, or beside it once the card is very wide. Cards in a grid are unchanged. No new pictures and no API change.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 2026-12-08 | Dashboard: the Next 7 Days timeline is gone (Coming Up and the Calendar page cover the week ahead), and Needs Attention moves from the rail into its place at the bottom of the main column. The dashboard no longer loads the week's bookings. On a wide screen the two columns end level whichever property is chosen: Damage Reports grows to the bottom of the main column as before, and when the rail is the taller one Needs Attention grows to meet it; Damage Reports is never shorter than 24rem (was 15rem). At medium widths the rail is Quick Actions and Supplies beside Coming Up, with Damage Reports across the bottom. No API change.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 2026-12-08 | Dashboard, the lone property's card: the label of each detail (Address, Stay times, Listed on, Management plan and the rest) is a size larger and bold, in ink instead of grey; its value below is regular weight so the label leads. The three figures' labels (Occupancy, Nights booked, Gross) match. Cards in a grid are unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 2026-12-08 | "You own this" pill (My Properties cards and the owner's property page): the key icon is removed, leaving the words in the sky outline. "You clean here" keeps its sparkles.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 2026-12-08 | The role pills on My Properties cards and the owner's property page are in Title Case: "You Own This" and "You Clean Here". The cleaner page's "You clean here" eyebrow above the property name is unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 2026-12-08 | KPI cards everywhere (dashboard month and year to date, Properties, Bookings, Calendar, Expenses, Statements, Supplies, Damage) and the owner's Your Month tiles: the label at the top of each card is a size larger (14px) and bold, in ink instead of grey, so it reads at a glance. A label too long for a narrow card wraps onto balanced lines. The small-caps labels (owner year card, owner home, cleaner schedule counts) are unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 2026-12-08 | Supplies page (admin) redesigned: a toggle to show All, Out, Running low or Low soon (with counts), Collapse all / Expand all, and one collapsible card per property whose header shows its photo, name, town, last check and counts. Inside, items sit in a panel per area as compact rows (name and status with Restocked beside them, the bar and what's left, when checked and the restock point) in place of loose tiles. The page also loads the properties list for each card's town and photo. No API change.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-12-08 | Supplies page: each item's "Restocked" button is now a small round tick (32px, named "Restocked: <item>" for screen readers, "Mark restocked" on hover). Its border and tick are green (`green-deep`); it tints green on hover and fills green while it saves and the row fades off.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 2026-12-09 | Property gains `ownerName` (free text, up to 120 characters, set by admins in Edit details). It shows in the property page's Details card. Admins and the property's owners read it; it is omitted for cleaners (policy `property:readOwnerName`). Migration `20261209100000_property_owner_name`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 2026-12-09 | Admin property page reorganised. The management plan is now a tile under a Management heading in the Details card (plan, fee, since when, History; Change opens a small inline form), and its separate Plan card is gone. Damage Reports moves beside Rooms. Details labels are bold and the group headings bigger and bold (the owner portal's details share them). Supplies (admin) gets a filter (All / To restock / Stocked / Not checked, with counts) and puts each area in its own panel. Owners and Cleaners lists owners and cleaners side by side, one row per person (initials, name, email, Remove), with the default cleaner chosen under Cleaners and adding someone in a panel below. Dev preview `/dev/admin-property`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 2026-12-09 | Admin property page, Owners and Cleaners: the Give Someone Access panel is white with a blue border (was grey).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 2026-12-09 | Supply level picker (Full / ¾ / ½ / ¼ / Empty, for cleaners and admins): hovering an option lifts a faint white pill under it and grows its label a touch; a tap presses it in. Colour changes only under reduced motion.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 2026-12-09 | Supply tiles (property supplies, for cleaners and admins): each tile's border, the same width all round, is in its status colour, like its bar: blue stocked, amber running low, rose out, grey not checked. The thick amber/rose strip down the left side is gone.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 2026-12-09 | Supplies on the admin property page: each area panel folds away from its heading (chevron; out and running-low pills stay in view while folded), with Collapse all / Expand all beside the filter. Areas start open. The cleaner and owner views are unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 2026-12-09 | Fix: opening a folded supply area no longer clips the top of its tiles' borders while it glides open (the panel body has room above the tiles).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 2026-12-09 | Owners and Cleaners: each person's Remove button has a red border and red text, and fills red (white text) on hover. New button style `danger-outline`; other red buttons are unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 2026-12-09 | Owners and Cleaners: the Remove button's hover fill is the same light red as the other delete buttons (was solid red with white text).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 2026-12-09 | Admin property page: a Calendar button in the header opens that property's month calendar in a dialog (its confirmed stays only, cleans to schedule, a month stepper, opening on this month). Clicking a stay opens its details; clicking a free day or Add booking adds one at this property. Reads `GET /v1/bookings?propertyId=` as the Calendar page does; no API change.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 2026-12-09 | Fix: in the compact month calendar (the property page's Calendar pop-up, the owner calendar) a day's Clean chip no longer overlaps the stay bars. Each day reserves the bars' height, so the chip sits below them and the day grows to fit. The full Calendar page is unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 2026-12-09 | Property Calendar pop-up: stepping months slides the new month in from the side moved towards (as the stepper's label does), and the dialog's height glides between five- and six-week months. While a month loads, the one shown stays, dimmed. Instant under reduced motion.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 2026-12-09 | Fix: dialogs no longer clip the top of their first row (the Calendar pop-up's month stepper, a booking's Details / Edit switch, focus outlines). The scrolling body has 4px of room above, taken from the header, so the spacing reads the same.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 2026-12-09 | Calendar bars (Calendar page, property Calendar pop-up, owner calendar): the guest's name and nights are in ink black on every channel colour, and read "Night" / "Nights" ("Andrew · 8 Nights"). Blocked bars stay grey. The Arrivals and Departures list keeps "nights" in its sentences.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2026-12-09 | Calendar bars (Calendar page, property Calendar pop-up, owner calendar): hovering or focusing a stay shows a styled card in place of the browser's plain tooltip: the guest (or Owner stay / Blocked), nights and channel beside the channel's colour, and the days in and out ("Sat, Oct 10 → Sun, Oct 18"), plus the property on a calendar of several. Same short pause (500ms); once one shows, the next opens at once. Web dependency: `@radix-ui/react-tooltip` 1.2.16, pinned to share Radix internals with Popover and Dialog.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 2026-12-09 | Every button moves like the primary: secondary, quiet, the red buttons, links styled as buttons, the restock tick, the cleaner's week stepper, the supply suggestions and Message TruHost lift 1px on hover and settle back when pressed (a shared `btn-motion` utility), each keeping its own colours and deepening its fill while pressed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 2026-12-09 | Headings (page, card, dialog and section titles) in every portal are set in Hanken Grotesk semibold, the same font as the rest of the app, instead of the Source Serif 4 serif. The change is one token (`--font-display`), and the serif font package is removed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 2026-12-09 | Admin dashboard: the revenue card is titled "Revenue Breakdown" (was "Where the Revenue Went").                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 2026-12-09 | Stepping a month (dashboard, bookings, expenses, statements, the admin and owner calendars, the owner home) keeps the page where it is scrolled: the router used to scroll back to the top on every step (`resetScroll: false` on the `?month=` navigation).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 2026-12-09 | Dashboard KPI cards: the "vs. previous month" chip sits on its own line under the supporting text, and the line is kept (empty) in months with no comparison (the month under way), so stepping between months never changes the cards' height or moves anything below them.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 2026-12-09 | Trends chart (dashboard and the year-to-date trend dialog): the first month (January, or the month the property's figures start) sits on the y-axis and the last at the right edge, instead of each month centred in its own column. Month names sit under their points; each month's hover and click area reaches halfway to its neighbours.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 2026-12-09 | Sign-in logo replaced with the supplied `truhost-logo-day.svg`: "TruHost" in navy and light blue with the extruded edge, the U curving round a small bird. The bird makes it taller for its width, so it shows 96px tall (80px on phones) to keep the wordmark about as wide as before. The sidebar's night logo is unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 2026-12-09 | Sign-in logo made bigger: 120px tall (96px on phones), up from 96px (80px).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2026-12-09 | Portal sidebar (and the portal loading screen) logo is the new supplied night SVG (`truhost-logo-night.svg`: "TruHost" in white and light blue #7CC8FF with an extruded edge, the U curving round a small bird), 80px tall (about 189px wide), alt "TruHost". The "Vacation rental management" line under it is removed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 2026-12-09 | Portal sidebar (and the portal loading screen): the gap between the logo and the nav is 16px, down from 32px, so the menu sits closer to the logo.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 2026-12-09 | Favicon is the supplied bird mascot (`truhost-bird-mascot.svg`: a light-blue bird with a key in its beak, navy outline) on a transparent background instead of the house emblem on a navy tile, since its dark outline and light fill show on light and dark tab bars: `favicon.ico` and `favicon-32.png` (32 px), `favicon-192.png`, and `apple-touch-icon.png` (180 px, the bird at about 78% on a solid navy #0D3A5C square; iOS rounds it).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 2026-12-09 | Property form (add and edit dialogs): section titles (Basics, Address, Layout, …) are 16px instead of 14px, and the form starts 16px further below the dialog's title and description, so the property name stands apart from the fields.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 2026-12-09 | People (admin Team page): each person's Deactivate button uses the `danger-outline` style of the Owners and Cleaners Remove buttons (red border and text, light red fill on hover), with a user-x icon and the accessible name "Deactivate <name>", instead of the grey quiet button.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-12-10 | Dashboard: the view switch reads **Year to Date** (capital D). The "Month to date" line over the four cards is gone, since "This month" already says it; a past month still shows its name, a future one "Booked so far", and Year to Date its month range.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2026-12-10 | Text-link buttons and switch options are in Title Case (small words such as "to", "of", "a" stay lowercase after the first word; hyphenated words keep their tail, e.g. "Owner-borne", "Check-in"). Switches (`PillTabs`) apply it to every option through `headlineCase` in `lib/format.ts`, e.g. "This Month", "Booked Tonight", "Not Started", "Approved, Coming Up"; status pills and sentences that reuse those words keep sentence case. Text links changed by hand: Full Calendar, See All, View Trend, View as Chart/Table, Try Again, Show All/Fewer Details, Show All N Items/Show Fewer, Your Schedule, N More, All Supplies at …, Mark All Read, Open in a New Tab, Open It, Add Receipts, Assign a Plan, Change Your Guide, Use a Backup Code Instead, and on sign-in Back to Sign In, Forgot Password?, Send a New Code, Use a Backup Code, Use Your Authenticator App, Sign Out. Boxed buttons ("Add booking", "Save changes") are unchanged, as are links inside a sentence.                                                                                                                                                                                                                                                                                                                                          |
| 2026-12-10 | Dashboard: the line over the four month cards no longer names a past month (e.g. "November 2026"), since the month picker shows it. It reads only "Booked so far" for a future month; Year to Date keeps its range (e.g. "Jan – Nov 2026").                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2026-12-10 | Dashboard Damage Reports card, when nothing is open: the note under "No open damage" reads "A cleaner or TruHost Admin reports appear here, along with the time remaining to claim."                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 2026-12-10 | My Properties feature card (someone with one or two properties): the layout is one line per room type with TruHost's own room icons (`RoomIcon`, in sky-deep) instead of the generic bed icon and pills: "1 Bedroom" (or "Studio"), then "N Bathroom(s)" below it, then "N Half Bath(s)" if entered (`layoutRows` in `lib/my-properties.ts`). The Check-in, Check-out and Sleeps tiles are white with a coloured outline each (sky, lavender, amber) instead of grey, their labels black and bold. "Listed on" is larger (13px) and extra-bold in black. The grid cards keep their pills.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 2026-12-10 | Admin Properties cards: the lines under the figures use TruHost's own icons instead of Lucide's (bed, bathtub, calendar, % sign, wifi; Archive keeps Lucide's, as the set has none) and read, one per line: "3 Bedrooms" (or "Studio"), "2 Bathrooms" ("· 1 Half Bath" when entered), where it stands tonight ("No Bookings Tonight" when free, with "· next check-in …" when one is coming; guest, owner or blocked as before), the plan as "TruPlan (22%)", and "Listing Not Synced" when no listing is linked ("Listed on Airbnb, Vrbo" otherwise). Sleeps is no longer on the card. The figure labels on every property card (Occupancy, Gross) are bold in ink, and on the Properties page the gross label names the whole month ("Gross, December").                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 2026-12-10 | Admin Properties cards: the facts under the figures use TruHost's 3D icons (`ToyIcon`, 22px, no tile, no motion) instead of the line icons: bed (bedrooms), bathtub (bathrooms), calendar (tonight), shield (plan), laptop with a house (listings), and a box for an archived property. A stay tonight is now shown in sky-deep text, since the pictures can't be tinted. Wording unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 2026-12-10 | Admin Properties page: the property cards sit inside the card that holds the Show switch and the search, as Bookings, Expenses, Damage, Time Off and Statements already do, instead of below it. The "nothing matches" message (with Clear filters) is inside it too, and the card's height glides when a filter or search changes how many properties show.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 2026-12-10 | Admin Properties page tiles: "Check-Ins (Next 7 Days)" and "Checkouts (Next 7 Days)" instead of "Check-Ins, Next 7 Days" and "Check-Outs, Next 7 Days".                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 2026-12-10 | Admin Team page (People and Invites tables): column headings are 14px, bold and in ink instead of 12px semibold grey (new `strong` option on `Th`; other tables unchanged), and the Status heading and its pills are centred in their column.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 2026-12-10 | Tables: when a row is hovered or focused (its grey, rounded highlight), the hairlines above and below it fade out with the fill instead of cutting across it. Applies to every interactive table (Team, Bookings, Expenses, Statements).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 2026-12-11 | Admin Team page (People and Invites): every row is the same height, so a row without a button (you, a deactivated person, an accepted or revoked invite) is as tall as one with Deactivate or Resend/Revoke (the actions cell keeps the buttons' 36px). Tables: the heading's line under the column names fades out too while the first row is highlighted, as the lines between rows do.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 2026-12-11 | Settings: 3D icons throughout. Ten new toy icons in `assets/icons/settings/` (from Flora, `design/icons-3d/fetch_settings.sh`): the section menu (profile, security, notifications, preferences, on white tiles; the open section's tile has a sky border), the pictures beside each setting (password, authenticator app and phone, backup codes, laptop, TruHost staff, property; `SettingRow` tiles are white), the notifications banner and the Confirm It's You dialog. Icons on buttons and the small column-heading glyphs stay as line icons.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-12-11 | Sidebar: the portal's name under the logo, tucked under "Host" just past the U's curve, in small sky-blue caps: Admin Portal (admins), Owner Portal (owners, including owners who also clean) or Cleaner Portal (cleaners); none for someone with no role yet (`portalLabel` in `lib/nav.ts`). Shown in the phone menu too.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2026-12-11 | Owner home, the month's earnings card: a light, see-through blue panel edged in the sidebar's navy. Its figures are the admin dashboard's KPI cards (`KpiCard`, two by two, four across from medium up), each with its small chart and a "vs" chip on the month before: Gross Revenue (a segment per stay), TruPlan Fee (share of gross), Expenses (share of gross, rose; its chip neutral), Nights Booked ("13 of 29", occupancy, a mark per night). The net's change sits beside it as a chip; adjustments, when there are any, are a line under it. View statement and See the stays are the main button (`buttonStyles()`) with 3D icons. `/v1/owner/month` gains `changes` (gross, fee and expenses in bps of the month before, occupancy in points), `stays`, `grossByStay`, `feeRatesBps`, `feeShareBps`, `expensesShareBps`, `availableNights`, `occupancyBps` and `nightsByDay`: headline figures stay the released statements' where released; the series come from the reporting functions for every property (a released month's bookings are locked, so they agree). `nightsByDay` and `grossByStay` moved to `reporting/series.ts`, shared with the admin dashboard.                                                                                                                                                    |
| 2026-12-11 | Owner home, the month's earnings card: a white card like the rest of the portal's (`bg-surface`, the `border-line-soft` hairline, the cards' padding), in place of the see-through blue panel with a navy edge; its heading is muted small caps. The KPI cards, chips and buttons inside are unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 2026-12-11 | Every button label is in Title Case: boxed buttons and their confirm-dialog labels ("Save Changes", "Add Booking", "View Statement"), the cleaner's start and book buttons, and the owner's View Receipt / View Statement links, as text links and switch options already were. Small words stay lower case after the first ("Add a Room", "Skip for Now"), but a verb's particle is capitalised ("Sign In", "Turn On", "Carry On"). Headings, sentences and screen-reader extras keep sentence case. The owner home's View Statement and See the Stays buttons lose their icons.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 2026-12-11 | Owner home, Supplies: the admin dashboard's Supplies card, in the right-hand column under Coming Up (where the admin keeps it). What needs restocking under the title ("1 to restock · 1 low soon", or "All stocked"); one row per item, those to restock first: its name (and property, across several), then its level in words over a small bar, coloured by urgency. Five rows (more when more need restocking); "See All" opens the rest in place, since owners have no Supplies page, and the foot says how many more and when the cleaners last checked. The row is one component, `components/supplies/supply-level-row.tsx`, shared by both cards; a notification still lights its row.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 2026-12-11 | Owner home's year card: titled "2026 at a Glance" ("From your released statements. Every figure is final."), its first figure labelled Net Revenue (was Net to you), and its four tiles white with a blue border instead of a grey fill.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 2026-12-11 | Owner home's year card: each tile has its own border colour, one per kind of figure: Net Revenue green (as gross revenue on the dashboard), Nights Booked sky blue (as on the dashboard), Occupancy lavender, Avg. Nightly Earnings gold.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 2026-12-11 | Owner home's Net to You by Month chart is drawn like the admin dashboard's month bars: released months are tinted pills in net revenue's green (outlined a shade darker, a soft shadow and the sheen), lifting on hover with the month and figure in a dark tooltip; the month in progress is the same pill, fainter with a dashed edge; months to come are a thin grey line. Months are lettered in bold tracked caps, the latest with a figure in ink. Its description reads "Released Statements & In Progress". The bar look (`tintedBarStyle`) is shared with the dashboard.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 2026-12-11 | Owner home's Good to Know card shows each item's icon in 3D on a white tile, as the admin's expense list does: an expense's category (Cleaning and Other borrow the nearest, as there), and the monthly statement for an adjustment. They were the line icons.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 2026-12-11 | Owner home's month card: the figure under the heading is labelled Net Revenue (Estimated Net Revenue before the statement is released), was Net to you, with more room above the label and between it and the figure.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-12-11 | Owner home's This Month So Far card: the note under the nights reads "Your statement will be ready in early January!" (was "Statement ready in early January."), without its sparkle icon.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 2026-12-11 | Owners write to TruHost from Settings: the "Questions About Your Property?" card (Message TruHost, an email to the contact address) moves from the owner home to Settings, under the section menu on wide screens and after the section on phones, for owners only; the owner tour's Questions? step shows it there, near the end. On the owner home, wide screens, the two columns end level: Net to You by Month grows (its bars with it) to the bottom of the rail, or the rail's last card grows to the bottom of the main column.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 2026-12-11 | Owner home's This Month So Far card becomes Month at a Glance: described by the month alone ("December 2026"), its figure labelled Estimated Net Revenue, its bar a strip of one mark per night in the dashboard's Nights Booked colours (nights stayed, then future bookings, then vacant, grouped by kind), keyed Nights Booked, Future Bookings and Vacant; the statement note sits in a white box edged in blue. The night colours are shared (`NIGHT_COLORS`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 2026-12-11 | Owner Statements list in the admin pages' style (as Damage): the statement cards sit in one card, sorted with the sliding switch (Newest, Oldest, Highest, Lowest) beside the year and month pickers, the list's height gliding as it changes. Each card is drawn like the admin's Damage cards: the 3D monthly-statement icon, its figure labelled Net Revenue, an arrow, and on hover it lifts with a deeper edge and shadow, the icon tilting and the arrow nudging.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 2026-12-11 | Owner Statements sorts by property and month by month too: By Property groups the cards under each property's name (A to Z, each newest first; offered only across several properties, and the cards don't repeat the name), By Month under each month (newest first, every property's statement for it together).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 2026-12-11 | Owner Statements group headings read "Harbour Suite – 3 Statements" ("1 Statement" for one), the count capitalised after a dash, was "· 3 statements".                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 2026-12-11 | Owner home's year tiles: their notes in Title Case, reworded: Paid Out This Year, By Guests, Nights Haven’t Been Booked (occupancy; was "Of the nights you didn’t use"), After Fees (avg. nightly earnings; was "After the cleaning fee").                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 2026-12-11 | Owner home's Occupancy tile note reads Nights Have Been Booked (was Nights Haven’t Been Booked): occupancy is the share of nights booked.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 2026-12-11 | Owner Calendar steps between months smoothly, as the admin's calendar does: the months either side load in the background, so the next one shows at once; while one still loads, the month on screen stays whole (dimmed) rather than putting its stays on the new grid; the new month slides in from the side stepped towards, and the height glides between five- and six-week months.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
