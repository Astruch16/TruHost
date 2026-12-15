import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import type { Booking, Property } from '@truhost/shared';
import { Plus, Search } from 'lucide-react';
import { useApi } from '../../lib/api-context';
import { addDays, todayIso } from '../../lib/dates';
import { formatBps } from '../../lib/format';
import { monthKey, monthLabel, shortDate } from '../../lib/months';
import {
  isBooked,
  listingNames,
  matchesSearch,
  tonightFor,
  weekAhead,
  type PropertiesFilter,
  type Tonight,
} from '../../lib/properties-overview';
import { propertyRanks } from '../../lib/property-looks';
import { queries } from '../../lib/queries';
import { ArchivePropertyDialog } from '../archive-property-dialog';
import { KpiCard, KpiOf } from '../dashboard/kpi-card';
import { DeletePropertyDialog } from '../delete-property-dialog';
import { PropertyCard } from '../property-card';
import { PropertyDialog } from '../property-dialog';
import { ErrorAlert, LoadError } from '../ui/alert';
import { AnimatedHeight } from '../ui/animated-height';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { EmptyState } from '../ui/empty-state';
import { Input } from '../ui/input';
import { PageHeader } from '../ui/page-header';
import { PillTabs } from '../ui/pill-tabs';
import { Skeleton } from '../ui/skeleton';
import { PropertyCardFacts } from './property-card-facts';

// One, two, three, then four across as the page widens, so three properties fill a laptop's row.
const GRID = 'grid grid-cols-1 gap-4 @xl/content:grid-cols-2 @5xl/content:grid-cols-3 @[100rem]/content:grid-cols-4';
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Admins: every property TruHost manages. Tonight and the week ahead across the properties, a filter (active, booked
 * or free tonight, archived) with a search, and a card per property: its photo, this month's occupancy and gross, and
 * under them its layout, where it stands tonight, its plan and where it's listed.
 *
 * Tonight and the week ahead are read off the bookings the API returns (dates only); no money is worked out here.
 */
export function AdminPropertiesPage() {
  const api = useApi();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<PropertiesFilter>('active');
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Property | null>(null);
  // The property each dialog is about stays after it closes, so the dialog can fade out with its name still in it.
  const [deleting, setDeleting] = useState<{ property: Property; open: boolean } | null>(null);
  const [archiving, setArchiving] = useState<{ property: Property; open: boolean } | null>(null);
  // Archived ones too, so the filter can count and show them.
  const list = useQuery(queries.properties(api, true));
  // This month's figures per property come from the reporting module, via the dashboard (archived properties
  // have none and show dashes).
  const month = monthKey();
  const figures = useQuery({ ...queries.dashboard(api, month, null), enabled: list.isSuccess });
  // The local date as the API judged it, once known.
  const today = figures.data?.today ?? todayIso();
  // A year ahead, so "next check-in" finds the next stay however far off it is.
  const stays = useQuery({
    ...queries.bookings(api, { from: today, to: addDays(today, 365) }),
    enabled: list.isSuccess && !figures.isPending,
  });
  const plans = useQuery({ ...queries.plans(api), enabled: list.isSuccess });

  const all = list.data?.items ?? [];
  const active = all.filter((p) => p.archivedAt === null);
  const archived = all.filter((p) => p.archivedAt !== null);
  const bookings: readonly Booking[] | null = stays.data?.items ?? null;
  const tonight = new Map<string, Tonight>(
    bookings ? active.map((p) => [p.id, tonightFor(bookings, p.id, today)]) : [],
  );
  const booked = active.filter((p) => {
    const t = tonight.get(p.id);
    return t !== undefined && isBooked(t);
  });
  const free = active.filter((p) => tonight.get(p.id)?.state === 'free');
  const week = bookings ? weekAhead(bookings, new Set(active.map((p) => p.id)), today) : null;
  const nameOf = (id: string) => all.find((p) => p.id === id)?.name ?? '';
  const cities = new Set(active.map((p) => `${p.city}, ${p.province}`)).size;

  const figuresFor = (id: string) => {
    if (figures.isPending) return 'loading' as const;
    return figures.data?.properties.find((f) => f.id === id) ?? null;
  };
  // "TruPlan (22%)": the name from the plans list, the rate in force from the month's figures. Undefined (the line is
  // left out) when the figures couldn't be loaded, since "no plan" would then be a guess.
  const planFor = (id: string) => {
    if (figures.isPending) return 'loading' as const;
    if (figures.error) return undefined;
    const rate = figures.data?.properties.find((f) => f.id === id)?.feeRateBps ?? null;
    if (rate === null) return null;
    const name = plans.data?.items.find((plan) => plan.properties.some((p) => p.id === id))?.name;
    return name ? `${name} (${formatBps(rate)})` : `${formatBps(rate)} of monthly gross`;
  };

  const groups: Record<PropertiesFilter, Property[]> = { active, booked, free, archived };
  const filters: { key: PropertiesFilter; label: string; count?: number }[] = [
    { key: 'active', label: 'Active', count: active.length },
    { key: 'booked', label: 'Booked tonight', count: bookings ? booked.length : undefined },
    { key: 'free', label: 'Free tonight', count: bookings ? free.length : undefined },
    { key: 'archived', label: 'Archived', count: archived.length },
  ];
  const shown = groups[filter].filter((p) => matchesSearch(p, search));
  // A property keeps its stand-in scene and tint whatever the filter, and when another is archived or added: its place in
  // the order they were created, archived ones included (this list has them all).
  const order = propertyRanks(all);
  const weekValue = (n: number | undefined) => (n === undefined ? '—' : n);
  const nextLine = (b: Booking | undefined, date: (b: Booking) => string) =>
    !week ? 'Loading…' : b ? `Next: ${nameOf(b.propertyId)}, ${shortDate(date(b))}` : 'None In The Next Week';

  return (
    <>
      <PageHeader
        title="Properties"
        description="Every property TruHost manages."
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus aria-hidden className="size-4" /> New Property
          </Button>
        }
      />
      <PropertyDialog
        open={creating}
        onOpenChange={setCreating}
        onCreated={(p) => void navigate({ to: '/admin/properties/$propertyId', params: { propertyId: p.id } })}
      />
      <PropertyDialog property={editing} open={editing !== null} onOpenChange={(open) => !open && setEditing(null)} />
      {deleting && (
        // The same dialog as on the property's own page: it checks with the API first, and a property with financial
        // records or damage evidence is offered Archive instead. Keyed, so each property starts with an empty box.
        <DeletePropertyDialog
          key={deleting.property.id}
          property={deleting.property}
          open={deleting.open}
          onOpenChange={(open) => setDeleting({ property: deleting.property, open })}
          onArchive={() => setArchiving({ property: deleting.property, open: true })}
          onDeleted={() => setDeleting({ property: deleting.property, open: false })}
        />
      )}
      {archiving && (
        <ArchivePropertyDialog
          key={archiving.property.id}
          property={archiving.property}
          open={archiving.open}
          onOpenChange={(open) => setArchiving({ property: archiving.property, open })}
        />
      )}
      {list.error ? (
        <ErrorAlert error={list.error} />
      ) : !list.data ? (
        <div role="status" aria-label="Loading properties" className="flex flex-col gap-6">
          <div className="grid grid-cols-2 gap-3 @2xl/content:grid-cols-4 @2xl/content:gap-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-28 rounded-2xl" />
            ))}
          </div>
          <div className={GRID}>
            <Skeleton className="h-96 rounded-inner" />
            <Skeleton className="h-96 rounded-inner" />
          </div>
        </div>
      ) : all.length === 0 ? (
        <EmptyState
          title="No properties yet"
          action={
            <Button onClick={() => setCreating(true)}>
              <Plus aria-hidden className="size-4" /> New Property
            </Button>
          }
        >
          Add the first property to start tracking bookings and cleans.
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-2 gap-3 @2xl/content:grid-cols-4 @2xl/content:gap-4">
            <KpiCard
              label="Properties"
              value={active.length}
              support={
                [
                  active.length > 0 ? `In ${plural(cities, 'City', 'Cities')}` : null,
                  archived.length > 0 ? `${archived.length} Archived` : null,
                ]
                  .filter(Boolean)
                  .join(' · ') || 'None active'
              }
            />
            <KpiCard
              label="Booked Tonight"
              value={bookings ? <KpiOf value={booked.length} of={active.length} /> : '—'}
              support={!bookings ? 'Loading…' : `${free.length} Free Tonight`}
            />
            <KpiCard
              label="Check-Ins (Next 7 Days)"
              value={weekValue(week?.checkIns.length)}
              support={nextLine(week?.checkIns[0], (b) => b.checkInDate)}
            />
            <KpiCard
              label="Checkouts (Next 7 Days)"
              value={weekValue(week?.checkOuts.length)}
              support={nextLine(week?.checkOuts[0], (b) => b.checkOutDate)}
            />
          </div>
          {figures.error && (
            <LoadError
              what={`${monthLabel(month)}’s figures`}
              onRetry={() => void figures.refetch()}
              retrying={figures.isFetching}
            />
          )}
          {stays.error && (
            <LoadError what="tonight’s stays" onRetry={() => void stays.refetch()} retrying={stays.isFetching} />
          )}
          {/* One card holds the switch, the search and the properties, as on Bookings, Expenses, Damage, Time Off and
              Statements. */}
          <Card>
            <div className="flex flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                {/* The sliding switch the dashboard, Expenses, Damage, Bookings, Time Off and Statements use. */}
                <PillTabs label="Show" options={filters} value={filter} onChange={setFilter} />
                <div className="relative w-full @xl/content:w-72">
                  <Search
                    aria-hidden
                    className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted"
                  />
                  <Input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search name, address or city"
                    aria-label="Search properties"
                    className="pl-10"
                  />
                </div>
              </div>
              {/* The card's height glides when the filter or the search changes how many properties there are. */}
              <AnimatedHeight>
                {shown.length === 0 ? (
                  <div key={filter} className="flex animate-fade-in flex-col items-center gap-3 px-6 py-10 text-center">
                    <p className="text-sm text-muted">
                      {search.trim()
                        ? `No ${filter === 'archived' ? 'archived ' : ''}properties match “${search.trim()}”.`
                        : filter === 'booked'
                          ? 'No one is staying tonight.'
                          : filter === 'free'
                            ? 'Every property is booked or blocked tonight.'
                            : filter === 'archived'
                              ? 'No archived properties.'
                              : 'No active properties.'}
                    </p>
                    {(search.trim() || filter !== 'active') && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setSearch('');
                          setFilter('active');
                        }}
                      >
                        Clear Filters
                      </Button>
                    )}
                  </div>
                ) : (
                  <ul aria-label="Properties" className={GRID}>
                    {shown.map((p) => {
                      const f = figuresFor(p.id);
                      const isArchived = p.archivedAt !== null;
                      return (
                        // Keyed by property, so a card that stays through a filter change stays put.
                        <li key={p.id} className="animate-fade-in">
                          <PropertyCard
                            property={{
                              id: p.id,
                              name: p.name,
                              location: `${p.addressLine1}, ${p.city}`,
                              archived: isArchived,
                              hasPlan: f && f !== 'loading' ? f.hasPlan : null,
                              photoUrl: p.coverPhoto?.thumbUrl ?? null,
                            }}
                            figures={figures.error ? null : f}
                            index={order.get(p.id) ?? 0}
                            revenueLabel={`Gross, ${monthLabel(month).split(' ')[0]!}`}
                            onEdit={() => setEditing(p)}
                            onDelete={() => setDeleting({ property: p, open: true })}
                            footer={
                              <PropertyCardFacts
                                layout={p}
                                tonight={stays.error ? null : (tonight.get(p.id) ?? 'loading')}
                                plan={planFor(p.id)}
                                listings={listingNames(p)}
                                archivedAt={p.archivedAt}
                              />
                            }
                          />
                        </li>
                      );
                    })}
                  </ul>
                )}
              </AnimatedHeight>
            </div>
          </Card>
        </div>
      )}
    </>
  );
}
