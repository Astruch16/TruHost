import { useState } from 'react';
import { createFileRoute, notFound } from '@tanstack/react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ApiClient } from '@truhost/api-client';
import { StatementDetail } from '../../components/statements/statement-detail';
import { StatementsPage } from '../../components/statements/statements-page';
import { ApiContext } from '../../lib/api-context';
import type { Statement, StatementMonth } from '../../lib/api-types';
import {
  CEDAR_DRAFT,
  CEDAR_FINALIZED,
  CEDAR_RELEASED,
  SEASIDE_DRAFT,
  SEPTEMBER,
} from '../../lib/dev-statement-fixtures';

const VIEWS = ['list', 'blocked', 'draft', 'pending', 'finalized', 'released'] as const;
type View = (typeof VIEWS)[number];

/**
 * Dev only: owner statements on a fake API (no sign-in), for review screenshots. `?view=` picks the page: the month
 * list, a draft that can't be finalized yet (`blocked`), one that can (`draft`), one with a stay waiting on its
 * payout (`pending`), `finalized` or `released`. Actions
 * move the fake statement along (finalize, release, adjustments). `?many=1` gives the month list fourteen properties,
 * enough for two pages. The real pages are /admin/statements.
 */
export const Route = createFileRoute('/dev/statements')({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  validateSearch: (search: Record<string, unknown>): { view: View; many: boolean } => ({
    view: VIEWS.includes(search.view as View) ? (search.view as View) : 'list',
    many: Boolean(search.many) && !['false', '0'].includes(String(search.many)),
  }),
  component: StatementsPreview,
});

const START: Record<View, Statement> = {
  list: CEDAR_DRAFT,
  blocked: SEASIDE_DRAFT,
  draft: CEDAR_DRAFT,
  pending: {
    ...CEDAR_DRAFT,
    pendingPayouts: [
      {
        bookingId: 'b6',
        checkInDate: '2026-09-29',
        checkOutDate: '2026-09-30',
        channel: 'AIRBNB',
        guestName: 'Late Payer',
      },
    ],
  },
  finalized: CEDAR_FINALIZED,
  released: CEDAR_RELEASED,
};

/** A minimal one-page PDF, so the preview dialog has something to show. */
const PDF = `%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj
3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]>>endobj
trailer<</Root 1 0 R>>
%%EOF`;

const SAMPLE_PHOTO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
<rect width="640" height="360" fill="#9fc4dc"/><path d="M0 250 L160 130 L300 240 L420 150 L640 260 V360 H0Z" fill="#3f6b5a"/>
<rect x="250" y="235" width="140" height="80" fill="#e8dcc0"/><path d="M235 240 L320 185 L405 240Z" fill="#b5483c"/>
<rect x="305" y="270" width="30" height="45" fill="#f3e7c4"/><rect x="0" y="310" width="640" height="50" fill="#2f5548"/>
</svg>`;
const SAMPLE_PHOTO = `data:image/svg+xml,${encodeURIComponent(SAMPLE_PHOTO_SVG)}`;

/** Ten more properties after September's four, cycling through the states. */
const EXTRA_NAMES = ['Alder', 'Birch', 'Cypress', 'Dogwood', 'Elm', 'Fir', 'Garry Oak', 'Hemlock', 'Juniper', 'Larch'];
const EXTRA_STATES = ['NOT_STARTED', 'DRAFT', 'FINALIZED', 'RELEASED'] as const;
const MANY: StatementMonth = {
  ...SEPTEMBER,
  items: [
    ...SEPTEMBER.items,
    ...EXTRA_NAMES.map((name, i) => {
      const state = EXTRA_STATES[i % EXTRA_STATES.length]!;
      return {
        property: { id: `p-extra-${i}`, name: `Fixture ${name}`, archived: false },
        statementId: state === 'NOT_STARTED' ? null : `s-extra-${i}`,
        state,
        nightsBooked: 8 + i,
        grossCents: 150_000 + i * 12_500,
        netCents: 104_000 + i * 9_100,
        blockers: state === 'DRAFT' && i % 3 === 1 ? 2 : 0,
        pendingPayouts: 0,
        finalizedAt: state === 'FINALIZED' || state === 'RELEASED' ? '2026-10-03T18:00:00.000Z' : null,
        releasedOn: state === 'RELEASED' ? '2026-10-06' : null,
      };
    }),
  ],
  totals: { ...SEPTEMBER.totals, counts: { NOT_STARTED: 4, DRAFT: 4, FINALIZED: 3, RELEASED: 3 } },
};

function fakeApi(view: View, many: boolean): ApiClient {
  const month = many ? MANY : SEPTEMBER;
  // The first property has a cover photo; the others show their stand-in scenes.
  const properties = month.items.map((r, i) => ({
    id: r.property.id,
    name: r.property.name,
    coverPhoto:
      i === 0 ? { id: 'photo-1', url: SAMPLE_PHOTO, thumbUrl: SAMPLE_PHOTO, expiresAt: '2099-01-01T00:00:00Z' } : null,
  }));
  let current: Statement = START[view];
  const respond = (data: unknown, status = 200) =>
    Promise.resolve({ data, error: status >= 400 ? data : undefined, response: new Response(null, { status }) });
  const byId = (id: string) => (id === SEASIDE_DRAFT.id ? (view === 'blocked' ? current : SEASIDE_DRAFT) : current);
  return {
    GET: (path: string, init?: { params?: { path?: { id?: string } } }) => {
      const id = init?.params?.path?.id ?? '';
      if (path === '/v1/statements') return respond(month);
      if (path === '/v1/properties') return respond({ items: properties });
      if (path === '/v1/statements/{id}') return respond(byId(id));
      if (path === '/v1/statements/{id}/preview') return respond(new Blob([PDF], { type: 'application/pdf' }));
      if (path === '/v1/files/{id}/url')
        return respond({
          url: 'about:blank',
          expiresAt: '2026-10-15T20:00:00.000Z',
          contentType: 'application/pdf',
          filename: 'receipt.pdf',
        });
      return respond({ items: [] });
    },
    DELETE: () => respond(undefined, 204),
    POST: (path: string, init: { body: Record<string, unknown> }) => {
      if (path === '/v1/statements/{id}/finalize') current = { ...CEDAR_FINALIZED, adjustments: current.adjustments };
      if (path === '/v1/statements/{id}/release') {
        current = {
          ...CEDAR_RELEASED,
          released: {
            ...CEDAR_RELEASED.released!,
            on: String(init.body.releasedOn),
            paymentReference: (init.body.paymentReference as string | null) ?? null,
          },
        };
      }
      if (path === '/v1/statements/{id}/adjustments') {
        const amountCents = init.body.amountCents as number;
        current = {
          ...current,
          totals: {
            ...current.totals,
            adjustmentsCents: current.totals.adjustmentsCents + amountCents,
            netCents: current.totals.netCents + amountCents,
          },
          adjustments: [
            ...current.adjustments,
            {
              id: `a${current.adjustments.length + 1}`,
              amountCents,
              reason: String(init.body.reason),
              corrects: null,
              createdAt: new Date().toISOString(),
              createdBy: { id: 'u-admin', firstName: 'Adam', lastName: 'Struch' },
              voidedAt: null,
              voidReason: null,
            },
          ],
        };
      }
      if (path === '/v1/statements/generate') return respond({ ...month, created: 1 });
      return respond(current);
    },
  } as unknown as ApiClient;
}

function StatementsPreview() {
  const { view, many } = Route.useSearch();
  const [api] = useState(() => fakeApi(view, many));
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  const [month, setMonth] = useState('2026-09');
  return (
    <ApiContext.Provider value={api}>
      <QueryClientProvider client={client}>
        <div className="@container/content min-h-dvh bg-ground px-4 py-6 @2xl/content:px-8 @2xl/content:py-8">
          <div className="mx-auto max-w-[1680px]">
            {view === 'list' ? (
              <StatementsPage month={month} onMonthChange={setMonth} />
            ) : (
              <StatementDetail statementId={START[view].id} />
            )}
          </div>
        </div>
      </QueryClientProvider>
    </ApiContext.Provider>
  );
}
