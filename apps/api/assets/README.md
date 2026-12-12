# API assets

Files the API reads at runtime (resolved from `src/` and `dist/` alike, two levels up). Used by the owner statement
PDF (`src/statements/statement-pdf.ts`), which PDFKit draws and which can embed only PNG or JPEG.

- `brand/truhost-logo-night.png`: the web app's night logo (`apps/web/src/assets/brand/truhost-logo-night.svg`),
  rendered 900px wide on a transparent background and cropped to its edges (855 × 338).
- `icons/*.png`: the web app's 3D icons (`apps/web/src/assets/icons/*/<name>@3x.png`), resized to 96px. Summary rows
  and section headings use `revenue` (empty-states/revenue), `fee` (details/cleaner-pay), `expenses`
  (empty-states/no-receipts), `owner-stay-cleaning` (details/cleaning-fee), `adjustments` (notices/monthly-statement),
  `stays` (empty-states/no-bookings) and `owner-stays` (empty-states/time-off); `category-*` are the
  expense-categories set.

The font, Hanken Grotesk, comes from the `@fontsource/hanken-grotesk` package (OFL-1.1).
