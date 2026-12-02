import { useState } from 'react';
import { createFileRoute, notFound } from '@tanstack/react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ApiClient } from '@truhost/api-client';
import type { Clean, CleanRoom } from '@truhost/shared';
import { CleanChecklist, CompletedClean } from '../../components/cleaner/clean-checklist';
import { PageHeader } from '../../components/ui/page-header';
import { ApiContext } from '../../lib/api-context';
import { todayIso } from '../../lib/dates';

/**
 * Dev only: a cleaner's checklist on sample data (no sign-in), for review screenshots: the before-photos step with a
 * few rooms done, or `?done=1`, the finished clean's "What was done".
 */
export const Route = createFileRoute('/dev/clean')({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  validateSearch: (search: Record<string, unknown>) => ({ done: Boolean(search.done) }),
  component: CleanPreview,
});

/** A drawn stand-in for a room photo, in the given colours. */
const shot = (wall: string, floor: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="${wall}"/><rect y="200" width="400" height="100" fill="${floor}"/><rect x="150" y="70" width="100" height="80" fill="#fff" opacity=".7"/></svg>`,
  )}`;

const photo = (roomId: string, phase: 'BEFORE' | 'AFTER', url: string) => ({
  id: `${roomId}-${phase}`,
  roomId,
  phase,
  url,
  thumbUrl: url,
  expiresAt: '2099-01-01T00:00:00.000Z',
  uploadedBy: { id: 'u1', firstName: 'Casey', lastName: 'Clean' },
  createdAt: '2026-11-20T19:00:00.000Z',
});

const ROOMS: [CleanRoom['type'], string, string, string][] = [
  ['ENTRY', 'Entry', '#e9e1d4', '#b89b78'],
  ['LIVING', 'Living room', '#dfe7ee', '#a7865f'],
  ['KITCHEN', 'Kitchen', '#f1ece2', '#8d9aa5'],
  ['BEDROOM', 'Bedroom · Primary', '#e4e0ec', '#b49c80'],
  ['BATHROOM', 'Bathroom · Ensuite', '#e3eef2', '#c9ced3'],
  ['HOT_TUB', 'Hot tub', '#d9e6dc', '#9a7b5c'],
];

function clean(done: boolean): Clean {
  const today = todayIso();
  return {
    id: 'c1',
    property: { id: 'p1', name: 'Cedar Cabin', city: 'Whistler' },
    kind: 'TURNOVER',
    status: done ? 'COMPLETE' : 'IN_PROGRESS',
    scheduledDate: today,
    stay: null,
    window: { from: { date: today, time: '11:00' }, until: { date: today, time: '16:00' } },
    assignedCleaner: { id: 'u1', firstName: 'Casey', lastName: 'Clean' },
    cleanerPayCents: 9000,
    notes: null,
    startedAt: '2026-11-20T18:00:00.000Z',
    completedAt: done ? '2026-11-20T21:00:00.000Z' : null,
    cancelledAt: null,
    cancelReason: null,
    progress: { rooms: ROOMS.length, done: done ? ROOMS.length : 0 },
    rooms: ROOMS.map(([type, displayName, wall, floor], i) => {
      const id = `r${i}`;
      const url = shot(wall, floor);
      return {
        id,
        type,
        displayName,
        before: done || i < 3 ? [photo(id, 'BEFORE', url)] : [],
        after: done ? [photo(id, 'AFTER', url)] : [],
      };
    }),
    checklist: {
      beforePhotos: { done },
      damage: { found: done ? false : null, reports: [], done },
      stockCount: { items: 4, counted: done ? 4 : 0, done, restock: [] },
      afterPhotos: { done },
      current: done ? null : 'BEFORE_PHOTOS',
    },
    today,
    can: {
      start: false,
      addPhotos: !done,
      addAfterPhotos: false,
      checkDamage: false,
      countStock: false,
      complete: false,
      book: false,
    },
  };
}

/** Every list the checklist might open comes back empty. */
const fakeApi = {
  GET: () => Promise.resolve({ data: { items: [], nextCursor: null }, response: new Response(null, { status: 200 }) }),
} as unknown as ApiClient;

function CleanPreview() {
  const { done } = Route.useSearch();
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  const c = clean(done);
  return (
    <QueryClientProvider client={queryClient}>
      <ApiContext.Provider value={fakeApi}>
        <div className="@container/content mx-auto flex max-w-5xl flex-col gap-6 p-4 sm:p-8">
          <PageHeader title="Clean checklist (dev preview)" />
          {done ? (
            <CompletedClean clean={c} />
          ) : (
            <CleanChecklist
              clean={c}
              onUpdated={() => {}}
              onFinish={() => {}}
              finishing={false}
              finishError={null}
              missing={null}
            />
          )}
        </div>
      </ApiContext.Provider>
    </QueryClientProvider>
  );
}
