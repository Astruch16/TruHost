import { useState, type ReactNode } from 'react';
import { createFileRoute, notFound } from '@tanstack/react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ApiClient } from '@truhost/api-client';
import { OWN_PROPERTY_PLAN_ID, type Plan } from '@truhost/shared';
import { PlansPage } from '../../components/plans/plans-page';
import { ApiContext } from '../../lib/api-context';

/**
 * Dev only: the admin Plans page on a fake API (no sign-in), for review screenshots. Creating and editing a plan, and
 * turning one off or on, change the list in memory. `?archived=1` starts with a plan that is off.
 */
export const Route = createFileRoute('/dev/plans')({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  validateSearch: (search: Record<string, unknown>) => ({
    archived: Boolean(search.archived) && !['false', '0'].includes(String(search.archived)),
  }),
  component: PlansPreview,
});

const SAMPLE_PHOTO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
<rect width="640" height="360" fill="#9fc4dc"/><path d="M0 250 L160 130 L300 240 L420 150 L640 260 V360 H0Z" fill="#3f6b5a"/>
<rect x="250" y="235" width="140" height="80" fill="#e8dcc0"/><path d="M235 240 L320 185 L405 240Z" fill="#b5483c"/>
<rect x="305" y="270" width="30" height="45" fill="#f3e7c4"/><rect x="0" y="310" width="640" height="50" fill="#2f5548"/>
</svg>`;
const SAMPLE_PHOTO = `data:image/svg+xml,${encodeURIComponent(SAMPLE_PHOTO_SVG)}`;

const PROPERTIES = [
  // The first has a cover photo; the others show their stand-in scenes.
  {
    id: 'p1',
    name: 'Fixture Suite',
    coverPhoto: { id: 'photo-1', url: SAMPLE_PHOTO, thumbUrl: SAMPLE_PHOTO, expiresAt: '2099-01-01T00:00:00Z' },
  },
  { id: 'p2', name: 'Fixture Cabin', coverPhoto: null },
  { id: 'p3', name: 'Fixture Retreat', coverPhoto: null },
  { id: 'p4', name: 'Fixture Loft', coverPhoto: null },
];
const on = (...ids: string[]) => PROPERTIES.filter((p) => ids.includes(p.id)).map(({ id, name }) => ({ id, name }));

const PLANS: Plan[] = [
  {
    id: OWN_PROPERTY_PLAN_ID,
    name: 'Own property',
    description: 'No management fee: for properties TruHost staff own themselves.',
    managementFeeBps: 0,
    inUse: true,
    properties: on('p4'),
    archivedAt: null,
  },
  {
    id: 'plan-1',
    name: 'TruPlan',
    description: 'Full-service management',
    managementFeeBps: 2200,
    inUse: true,
    properties: on('p1', 'p2', 'p3'),
    archivedAt: null,
  },
  {
    id: 'plan-2',
    name: 'TruPlan Lite',
    description: 'Listing and guest messaging only',
    managementFeeBps: 1250,
    inUse: false,
    properties: [],
    archivedAt: null,
  },
];
const ARCHIVED: Plan = {
  id: 'plan-3',
  name: 'Launch offer',
  description: 'First-year rate for the first owners',
  managementFeeBps: 1800,
  inUse: true,
  properties: [],
  archivedAt: '2026-09-01T17:00:00Z',
};

type Init = { params?: { path?: { id?: string } }; body?: Partial<Plan> };

function fakeApi(archived: boolean): ApiClient {
  let plans = archived ? [...PLANS, ARCHIVED] : [...PLANS];
  const respond = (data: unknown, status = 200) =>
    Promise.resolve({ data, error: undefined, response: new Response(null, { status }) });
  const change = (id: string | undefined, patch: Partial<Plan>) => {
    plans = plans.map((p) => (p.id === id ? { ...p, ...patch } : p));
    return respond(plans.find((p) => p.id === id));
  };
  return {
    // A fresh list each time, so a change shows.
    GET: (path: string) => respond({ items: path === '/v1/plans' ? [...plans] : PROPERTIES, nextCursor: null }),
    POST: (path: string, init: Init) => {
      if (path === '/v1/plans/{id}/archive') {
        return change(init.params?.path?.id, { archivedAt: new Date().toISOString() });
      }
      if (path === '/v1/plans/{id}/unarchive') return change(init.params?.path?.id, { archivedAt: null });
      const created = { ...init.body, id: `plan-${plans.length + 1}`, inUse: false, properties: [], archivedAt: null };
      plans = [...plans, created as Plan];
      return respond(created, 201);
    },
    PATCH: (_path: string, init: Init) => change(init.params?.path?.id, init.body ?? {}),
    DELETE: (_path: string, init: Init) => {
      plans = plans.filter((p) => p.id !== init.params?.path?.id);
      return respond(undefined, 204);
    },
  } as unknown as ApiClient;
}

function Pane({ label, width, children }: { label: string; width?: string; children: ReactNode }) {
  return (
    <section aria-label={label} data-pane={label} className="flex flex-col gap-2">
      <h2 className="text-sm font-semibold text-muted">{label}</h2>
      <div className="@container/content" style={width ? { maxWidth: width } : undefined}>
        {children}
      </div>
    </section>
  );
}

function Preview({ archived, children }: { archived: boolean; children: ReactNode }) {
  const [api] = useState(() => fakeApi(archived));
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  return (
    <ApiContext.Provider value={api}>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </ApiContext.Provider>
  );
}

function PlansPreview() {
  const { archived } = Route.useSearch();
  return (
    <div className="min-h-dvh bg-ground px-4 py-8 @2xl/content:px-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-10">
        <Pane label="Plans">
          <Preview archived={archived}>
            <PlansPage />
          </Preview>
        </Pane>
        <Pane label="Plans (phone)" width="390px">
          <Preview archived={archived}>
            <PlansPage />
          </Preview>
        </Pane>
      </div>
    </div>
  );
}
