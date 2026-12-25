import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { unwrap } from '@truhost/api-client';
import { SUPPLY_CATEGORY_LABELS, type SupplyCategory, type SupplyItem } from '@truhost/shared';
import { Check, ChevronDown, ChevronsDownUp, ChevronsUpDown, History, Pencil, Plus, Settings2, X } from 'lucide-react';
import { useApi } from '../../lib/api-context';
import { cx } from '../../lib/cx';
import { useSlidingHighlight } from '../../lib/motion';
import { useSpotlight } from '../../lib/spotlight';
import { queries } from '../../lib/queries';
import {
  CATEGORY_ORDER,
  checkedAgo,
  groupByCategory,
  LEVEL_OPTIONS,
  levelText,
  matchesSupplyFilter,
  organizeSupplies,
  restockCount,
  SUPPLY_FILTER_LABELS,
  SUPPLY_SORT_LABELS,
  supplyFilterCounts,
  type SupplyFilter,
  type SupplySort,
  suggestedSupplies,
  suppliesSummary,
  THRESHOLD_OPTIONS,
  supplyName,
} from '../../lib/supplies';
import { SuppliesIllustration } from '../illustrations/supplies';
import { ErrorAlert, LoadError } from '../ui/alert';
import { AnimatedHeight } from '../ui/animated-height';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { ConfirmDialog, Dialog } from '../ui/dialog';
import { EmptyState } from '../ui/empty-state';
import { Field } from '../ui/field';
import { Input } from '../ui/input';
import { Pill } from '../ui/pill';
import { PillTabs } from '../ui/pill-tabs';
import { Select } from '../ui/select';
import { Skeleton } from '../ui/skeleton';
import { CategoryHeading, CategoryIcon } from './category-heading';
import { SupplyBar, SupplyMeta } from './supply-bar';
import { SupplyTile } from './supply-tile';
import { Lingering } from '../ui/lingering';

/**
 * - view: owners. Health bars and what needs restocking; tap a name for its history. Filter by state (to restock,
 *   stocked, not checked) and order them: restock first, by area, lowest first or A–Z.
 * - report: cleaners. Each item also has one-tap levels (Full, ¾, ½, ¼, Empty) that save straight away.
 * - manage: admins. Report, plus add (from the common list or by name), edit, set the restock point, stop tracking,
 *   and "Restocked" for anything low.
 */
export type SuppliesMode = 'view' | 'report' | 'manage';

/**
 * A property's supplies as a card. Reaching an item's restock point (or empty) tells TruHost and the owners; the API
 * decides that, and works out each item's state, so this only shows what it returns.
 */
export function SuppliesCard({
  propertyId,
  mode,
  onManage,
  className,
}: {
  propertyId: string;
  mode: SuppliesMode;
  /** View mode for an admin: opens the editor (e.g. in a dialog). */
  onManage?: () => void;
  className?: string;
}) {
  const supplies = useQuery(queries.supplies(useApi(), propertyId));
  const items = supplies.data?.items ?? [];
  const due = restockCount(items);
  return (
    <Card
      title={
        <span className="flex flex-wrap items-center gap-2">
          Supplies
          {due > 0 && <Pill tone={items.some((i) => i.state === 'OUT') ? 'rose' : 'amber'}>{due} To Restock</Pill>}
        </span>
      }
      description={
        items.length === 0
          ? 'What’s kept stocked for guests, and how full it is.'
          : `${lastChecked(items)}${due > 0 ? '' : ` · ${suppliesSummary(items)}`}.`
      }
      className={className}
      actions={
        onManage ? (
          <Button variant="secondary" size="sm" onClick={onManage}>
            <Settings2 aria-hidden className="size-4" /> Manage Supplies
          </Button>
        ) : undefined
      }
    >
      <SuppliesBody propertyId={propertyId} mode={mode} />
    </Card>
  );
}

/** The admin editor without the card around it (for a dialog). */
export function SuppliesEditor({ propertyId }: { propertyId: string }) {
  return <SuppliesBody propertyId={propertyId} mode="manage" />;
}

function SuppliesBody({ propertyId, mode }: { propertyId: string; mode: SuppliesMode }) {
  const api = useApi();
  const qc = useQueryClient();
  const query = queries.supplies(api, propertyId);
  const supplies = useQuery(query);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [history, setHistory] = useState<SupplyItem | null>(null);
  const [filter, setFilter] = useState<SupplyFilter>('ALL');
  const [sort, setSort] = useState<SupplySort>('RESTOCK');
  // Areas closed here (admins); every area starts open.
  const [closed, setClosed] = useState<ReadonlySet<SupplyCategory>>(() => new Set());

  const record = useMutation({
    mutationFn: (reading: { supplyItemId: string; levelPct: number }) =>
      unwrap(
        api.POST('/v1/properties/{id}/supply-statuses', {
          params: { path: { id: propertyId } },
          body: { readings: [{ ...reading, note: null }] },
        }),
      ),
    onSuccess: async (data) => {
      qc.setQueryData(query.queryKey, data);
      // The restock list, histories, and the bell (an admin who reports may be told too).
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['supplies'], predicate: (q) => q.queryKey[1] !== 'property' }),
        qc.invalidateQueries({ queryKey: ['me', 'notifications'] }),
      ]);
    },
  });

  if (supplies.error) {
    return <LoadError what="the supplies" onRetry={() => void supplies.refetch()} retrying={supplies.isFetching} />;
  }
  if (!supplies.data) {
    return (
      <div role="status" aria-label="Loading supplies" className="flex flex-col gap-4">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-12" />
        ))}
      </div>
    );
  }
  const items = supplies.data.items;
  const canReport = mode !== 'view';
  const pending = record.isPending ? record.variables : undefined;

  if (items.length === 0) {
    return mode === 'manage' ? (
      <StarterSetup propertyId={propertyId} />
    ) : (
      <EmptyState size="compact" illustration={<SuppliesIllustration />} title="No supplies tracked yet">
        {mode === 'report'
          ? 'TruHost sets up the list of supplies kept here. Once it does, you can mark how full each one is.'
          : 'TruHost sets up the list of supplies kept here, then you’ll see how full each one is.'}
      </EmptyState>
    );
  }

  const manage = mode === 'manage';
  const view = mode === 'view';
  const filtering = manage || view;
  const counts = supplyFilterCounts(items);
  const shown = filtering ? items.filter((i) => matchesSupplyFilter(i, filter)) : items;
  // Owners: as they choose (restock first to begin with). Cleaners and admins: by area, as a walkthrough goes.
  const groups = view ? organizeSupplies(shown, sort) : groupByCategory(shown);
  const filterTabs = (
    <PillTabs
      label="Show supplies"
      value={filter}
      onChange={setFilter}
      options={(['ALL', 'RESTOCK', 'OK', 'UNKNOWN'] as const).map((key) => ({
        key,
        label: SUPPLY_FILTER_LABELS[key],
        count: counts[key],
      }))}
    />
  );
  const anyOpen = groups.some((g) => !closed.has(g.category as SupplyCategory));
  const toggle = (category: SupplyCategory) =>
    setClosed((prev) => {
      const next = new Set(prev);
      if (!next.delete(category)) next.add(category);
      return next;
    });
  // Tiles fill the card's width: one column on a phone, three or four across a wide card.
  const tiles = (list: SupplyItem[]) => (
    <ul
      className={cx(
        'grid items-start gap-3',
        mode === 'view'
          ? 'grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))]'
          : 'grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))]',
      )}
    >
      {list.map((item) =>
        editing === item.id ? (
          <li key={item.id} className="col-span-full rounded-inner bg-surface shadow-card-inner p-4">
            <EditSupply item={item} existing={items} onDone={() => setEditing(null)} />
          </li>
        ) : (
          <SupplyRow
            key={item.id}
            item={item}
            mode={mode}
            pendingPct={pending?.supplyItemId === item.id ? pending.levelPct : null}
            onReport={canReport ? (levelPct) => record.mutate({ supplyItemId: item.id, levelPct }) : undefined}
            onEdit={manage ? () => setEditing(item.id) : undefined}
            onHistory={mode === 'report' ? undefined : () => setHistory(item)}
          />
        ),
      )}
    </ul>
  );

  return (
    <div className="flex flex-col gap-5">
      {view && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {filterTabs}
          <div className="w-full sm:w-44">
            <Select
              aria-label="Sort supplies"
              value={sort}
              onValueChange={(v) => setSort(v as SupplySort)}
              options={(['RESTOCK', 'AREA', 'LEVEL', 'NAME'] as const).map((key) => ({
                value: key,
                label: SUPPLY_SORT_LABELS[key],
              }))}
            />
          </div>
        </div>
      )}
      {manage && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {filterTabs}
          <div className="flex flex-wrap items-center gap-2">
            {groups.length > 1 && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  setClosed(anyOpen ? new Set(groups.map((g) => g.category as SupplyCategory)) : new Set())
                }
              >
                {anyOpen ? (
                  <>
                    <ChevronsDownUp aria-hidden className="size-4" /> Collapse All
                  </>
                ) : (
                  <>
                    <ChevronsUpDown aria-hidden className="size-4" /> Expand All
                  </>
                )}
              </Button>
            )}
            {!adding && (
              <Button size="sm" onClick={() => setAdding(true)}>
                <Plus aria-hidden className="size-4" /> Add a Supply
              </Button>
            )}
          </div>
        </div>
      )}
      {manage && adding && <AddSupply propertyId={propertyId} existing={items} onDone={() => setAdding(false)} />}
      {filtering && shown.length === 0 && (
        <p className="rounded-inner bg-ground/70 px-4 py-6 text-center text-sm text-muted ring-1 ring-line-soft">
          {filter === 'RESTOCK'
            ? 'Nothing needs restocking.'
            : filter === 'OK'
              ? 'Nothing is marked stocked yet.'
              : 'Everything has been checked.'}
        </p>
      )}
      {/* Admins: each area in its own panel, which folds away. Cleaners, and owners sorting by area: areas one under
          another, each after the first below a line. Owners otherwise: one list. The height glides as a filter or
          order changes it. */}
      <AnimatedHeight>
        <div className={cx('flex flex-col', manage ? 'gap-4' : 'gap-5')}>
          {groups.map((group) =>
            manage && group.label ? (
              <SupplyArea
                key={group.category}
                category={group.category as SupplyCategory}
                label={group.label}
                items={group.items}
                open={!closed.has(group.category as SupplyCategory)}
                onToggle={() => toggle(group.category as SupplyCategory)}
              >
                {tiles(group.items)}
              </SupplyArea>
            ) : (
              <section
                key={group.category}
                aria-label={group.label ?? 'Supplies'}
                className="border-t border-line-soft pt-5 first-of-type:border-t-0 first-of-type:pt-0"
              >
                {group.label && (
                  <CategoryHeading
                    category={group.category as SupplyCategory}
                    label={group.label}
                    count={group.items.length}
                  />
                )}
                {tiles(group.items)}
              </section>
            ),
          )}
        </div>
      </AnimatedHeight>
      <ErrorAlert error={record.error} />
      <Lingering value={history}>
        {(item, open) => <HistoryDialog item={item} open={open} onOpenChange={(o) => !o && setHistory(null)} />}
      </Lingering>
    </div>
  );
}

/**
 * An area's panel (admins): its heading is a button that folds the tiles away or back, gliding. While folded, pills
 * still say what's out or running low in it.
 */
function SupplyArea({
  category,
  label,
  items,
  open,
  onToggle,
  children,
}: {
  category: SupplyCategory;
  label: string;
  items: SupplyItem[];
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const bodyId = useId();
  const out = items.filter((i) => i.state === 'OUT').length;
  const low = items.filter((i) => i.state === 'LOW').length;
  return (
    <section aria-label={label} className="rounded-inner bg-ground/70 ring-1 ring-line-soft">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={onToggle}
          className="group flex w-full items-center gap-2.5 rounded-inner px-4 pt-3 pb-2 text-left transition-colors hover:bg-ground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-deep"
        >
          <CategoryIcon category={category} />
          {/* On a narrow card the pills drop below the name, so the count never breaks. */}
          <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="text-base font-bold text-ink">{label}</span>
            <span className="figure text-sm font-medium whitespace-nowrap text-muted">
              {items.length} {items.length === 1 ? 'item' : 'items'}
            </span>
            {(out > 0 || low > 0) && (
              <span className="flex flex-wrap gap-1.5 @xl/content:ml-auto">
                {out > 0 && (
                  <Pill tone="rose">
                    <span className="figure">{out}</span> Out
                  </Pill>
                )}
                {low > 0 && (
                  <Pill tone="amber">
                    <span className="figure">{low}</span> Low
                  </Pill>
                )}
              </span>
            )}
          </span>
          <span
            aria-hidden
            className="grid size-8 shrink-0 place-items-center rounded-full text-muted transition-colors group-hover:bg-surface group-hover:text-ink"
          >
            <ChevronDown className={cx('size-5 transition-transform duration-200', open && 'rotate-180')} />
          </span>
        </button>
      </h3>
      {/* Clipped at its own edge as it opens (the padding below keeps the tiles' borders whole), so no tile shows
          past the panel before the panel has opened to it. */}
      <AnimatedHeight bleed="0px">
        {open && (
          // The tiles' borders (and a notification's spotlight ring) are drawn just outside them, and the panel clips while
          // it glides open: room on every side keeps them whole.
          <div id={bodyId} className="px-3 pt-1 pb-3">
            {children}
          </div>
        )}
      </AnimatedHeight>
    </section>
  );
}

function SupplyRow({
  item,
  mode,
  pendingPct,
  onReport,
  onEdit,
  onHistory,
}: {
  item: SupplyItem;
  mode: SuppliesMode;
  pendingPct: number | null;
  onReport?: (levelPct: number) => void;
  onEdit?: () => void;
  onHistory?: () => void;
}) {
  const due = item.state === 'LOW' || item.state === 'OUT';
  // A tapped level shows on the bar straight away (the API still decides the item's state and colour).
  const level = pendingPct ?? item.levelPct;
  // Opened from a notification about this item: it glides into view and lights up.
  const { ref, lit } = useSpotlight<HTMLLIElement>(item.id);
  return (
    <SupplyTile ref={ref} lit={lit} tone={item.state}>
      <div className="flex min-h-7 items-start justify-between gap-2">
        {onHistory ? (
          <button
            type="button"
            onClick={onHistory}
            className="min-w-0 rounded-sm pt-0.5 text-left font-semibold text-pretty text-ink underline-offset-4 hover:underline"
            aria-label={`${item.name}: history`}
          >
            {supplyName(item.name)}
          </button>
        ) : (
          <span className="min-w-0 pt-0.5 font-semibold text-pretty text-ink">{supplyName(item.name)}</span>
        )}
        <span className="flex shrink-0 items-center gap-1">
          <StatePill state={item.state} />
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              aria-label={`Edit ${item.name}`}
              className="-mr-1.5 grid size-8 place-items-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink"
            >
              <Pencil aria-hidden className="size-4" />
            </button>
          )}
        </span>
      </div>
      {/* The level sits beside the bar, in a fixed width so bars line up across tiles. */}
      <div className="flex items-center gap-3">
        <SupplyBar
          name={item.name}
          levelPct={level}
          state={item.state}
          thresholdPct={item.thresholdPct}
          className="min-w-0 flex-1"
        />
        <span className="-mt-2 w-[5.25rem] shrink-0 text-right text-sm font-medium text-ink tabular-nums">
          {level === null ? <span className="text-muted">Not checked</span> : levelText(level)}
        </span>
      </div>
      {mode === 'manage' && (
        <SupplyMeta
          levelPct={item.levelPct}
          lastCheckedAt={item.lastCheckedAt}
          thresholdPct={item.thresholdPct}
          showLevel={false}
        />
      )}
      {onReport && (
        <LevelPicker
          name={item.name}
          current={item.levelPct}
          pendingPct={pendingPct}
          onPick={(pct) => pct !== item.levelPct && onReport(pct)}
        />
      )}
      {/* Restocked, and a cleaner's "TruHost has been told", close smoothly once the item is full again. Each carries
          its own space above (the tile's gap is cancelled), so nothing is left behind when closed. */}
      {mode === 'manage' && onReport && (
        <AnimatedHeight className="-mt-2.5">
          {due && (
            <div className="pt-2.5">
              <Button size="sm" block onClick={() => onReport(100)} loading={pendingPct === 100}>
                <Check aria-hidden className="size-4" /> Restocked
              </Button>
            </div>
          )}
        </AnimatedHeight>
      )}
      {mode === 'report' && (
        <AnimatedHeight className="-mt-2.5">
          {due && (
            <p
              className={cx('pt-2.5 text-xs font-medium', item.state === 'OUT' ? 'text-rose-deep' : 'text-amber-deep')}
            >
              {item.state === 'OUT' ? 'Out. ' : 'At its restock point. '}TruHost and the owner have been told.
            </p>
          )}
        </AnimatedHeight>
      )}
    </SupplyTile>
  );
}

/** "Checked 2 hours ago" (the most recent check of any item), or "Not checked yet". */
function lastChecked(items: SupplyItem[]): string {
  const times = items.flatMap((i) => (i.lastCheckedAt ? [new Date(i.lastCheckedAt).getTime()] : []));
  return times.length ? checkedAgo(new Date(Math.max(...times))) : 'Not checked yet';
}

function StatePill({ state }: { state: SupplyItem['state'] }) {
  if (state === 'OUT') return <Pill tone="rose">Out</Pill>;
  if (state === 'LOW') return <Pill tone="amber">Low</Pill>;
  // Not checked yet says so beside the bar; stocked needs no badge.
  return null;
}

/**
 * Five big options (thumb-sized on a phone) on one track, like the app's other switches: the current level is marked
 * by a white pill with a blue border (rose for Empty) that slides to a newly tapped level, which saves straight away.
 * Nothing is marked before the first check. Under the pointer an option lifts a faint white pill and its label grows
 * a touch; a tap presses it in (colour changes only, under reduced motion).
 */
function LevelPicker({
  name,
  current,
  pendingPct,
  onPick,
}: {
  name: string;
  current: number | null;
  pendingPct: number | null;
  onPick: (pct: number) => void;
}) {
  const group = useRef<HTMLDivElement>(null);
  const chosen = pendingPct ?? current;
  const { style, ready } = useSlidingHighlight(group, chosen === null ? '' : String(chosen));
  return (
    <div
      ref={group}
      role="group"
      aria-label={`How much ${name} is left`}
      aria-busy={pendingPct !== null || undefined}
      className="relative isolate grid grid-cols-5 rounded-control bg-ground p-1 ring-1 ring-line-soft"
    >
      <span
        aria-hidden
        className={cx(
          'pointer-events-none absolute top-0 left-0 -z-10 rounded-control-sm border bg-surface shadow-sm',
          chosen === 0 ? 'border-rose-deep' : 'border-primary',
          ready && 'transition-[transform,width,height,border-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
        )}
        style={style}
      />
      {LEVEL_OPTIONS.map((o) => {
        const on = chosen === o.pct;
        return (
          <button
            key={o.pct}
            type="button"
            data-option={String(o.pct)}
            aria-pressed={on}
            aria-label={`${name}: ${o.name}`}
            disabled={pendingPct !== null}
            onClick={() => onPick(o.pct)}
            className={cx(
              'group min-h-10 rounded-control-sm text-sm font-semibold disabled:cursor-progress',
              'transition-[color,background-color,transform] duration-200 ease-out enabled:active:scale-95',
              'motion-reduce:transition-colors motion-reduce:enabled:active:scale-100',
              'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-deep',
              on
                ? o.pct === 0
                  ? 'text-rose-deep'
                  : 'text-primary'
                : // Hovering an option lifts a faint white pill under it; the chosen one already sits on the white pill.
                  'text-muted enabled:hover:bg-surface/70 enabled:hover:text-ink enabled:hover:shadow-xs',
            )}
          >
            {/* The label grows a touch under the pointer, and the button presses in on a tap. */}
            <span className="inline-block transition-transform duration-200 ease-out group-enabled:group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-enabled:group-hover:scale-100">
              {o.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

const categoryOptions = CATEGORY_ORDER.map((c) => ({ value: c, label: SUPPLY_CATEGORY_LABELS[c] }));
const thresholdOptions = (current?: number) =>
  [...new Set([...THRESHOLD_OPTIONS, ...(current === undefined ? [] : [current])])]
    .sort((a, b) => a - b)
    .map((pct) => ({ value: String(pct), label: `${pct}%` }));

/** Add one supply by name, or pick from the common ones the property doesn't track yet. */
function AddSupply({
  propertyId,
  existing,
  onDone,
}: {
  propertyId: string;
  existing: SupplyItem[];
  onDone: () => void;
}) {
  const api = useApi();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<SupplyCategory>('OTHER');
  const [threshold, setThreshold] = useState('25');
  const add = useMutation({
    mutationFn: (body: { name: string; category: SupplyCategory; thresholdPct: number }) =>
      unwrap(api.POST('/v1/properties/{id}/supplies', { params: { path: { id: propertyId } }, body })),
    onSuccess: () => {
      setName('');
      return qc.invalidateQueries({ queryKey: ['supplies'] });
    },
  });
  const suggestions = suggestedSupplies(existing);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim()) add.mutate({ name: name.trim(), category, thresholdPct: Number(threshold) });
  };

  return (
    <div className="flex flex-col gap-4 rounded-inner border border-line bg-ground/60 p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="font-semibold text-ink">Add a supply</p>
        <button
          type="button"
          onClick={onDone}
          aria-label="Close"
          className="grid size-8 place-items-center rounded-full text-muted hover:bg-ink/5 hover:text-ink"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
      {suggestions.length > 0 && (
        <div>
          <p className="mb-2 text-sm text-muted">Common ones (tap to add):</p>
          <ul className="flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <li key={s.name}>
                <button
                  type="button"
                  disabled={add.isPending}
                  onClick={() => add.mutate({ name: s.name, category: s.category, thresholdPct: 25 })}
                  className="btn-motion btn-depth relative inline-flex min-h-9 items-center gap-1 rounded-full border border-line bg-surface px-3 text-sm font-medium text-ink hover:bg-sky-tint enabled:active:bg-primary-tint-strong disabled:opacity-60"
                >
                  <Plus aria-hidden className="size-3.5" /> {supplyName(s.name)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <form
        onSubmit={submit}
        className="grid grid-cols-1 gap-3 @xl/content:grid-cols-[minmax(0,1fr)_10rem_8rem_auto] @xl/content:items-end"
      >
        <Field label="Name">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            placeholder="e.g. Sugar packets"
          />
        </Field>
        <Field label="Kept In">
          <Select value={category} onValueChange={(v) => setCategory(v as SupplyCategory)} options={categoryOptions} />
        </Field>
        <Field label="Restock At">
          <Select value={threshold} onValueChange={setThreshold} options={thresholdOptions()} />
        </Field>
        <Button type="submit" loading={add.isPending} disabled={!name.trim()}>
          Add
        </Button>
      </form>
      <ErrorAlert error={add.error} />
    </div>
  );
}

function EditSupply({ item, existing, onDone }: { item: SupplyItem; existing: SupplyItem[]; onDone: () => void }) {
  const api = useApi();
  const qc = useQueryClient();
  const formId = useId();
  const [name, setName] = useState(item.name);
  const [category, setCategory] = useState<SupplyCategory>(item.category);
  const [threshold, setThreshold] = useState(String(item.thresholdPct));
  const [confirmRemove, setConfirmRemove] = useState(false);
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PATCH('/v1/supply-items/{id}', {
          params: { path: { id: item.id } },
          body: { name: name.trim(), category, thresholdPct: Number(threshold) },
        }),
      ),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['supplies'] });
      onDone();
    },
  });
  const remove = useMutation({
    mutationFn: () => unwrap(api.POST('/v1/supply-items/{id}/archive', { params: { path: { id: item.id } } })),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['supplies'] });
      setConfirmRemove(false);
      onDone();
    },
  });
  const clash = existing.some((i) => i.id !== item.id && i.name.toLowerCase() === name.trim().toLowerCase());

  return (
    <form
      id={formId}
      aria-label={`Edit ${item.name}`}
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) save.mutate();
      }}
      className="flex flex-col gap-3"
    >
      <div className="grid grid-cols-1 gap-3 @xl/content:grid-cols-[minmax(0,1fr)_10rem_8rem]">
        <Field label="Name" error={clash ? 'Already on this list.' : undefined}>
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoFocus />
        </Field>
        <Field label="Kept In">
          <Select value={category} onValueChange={(v) => setCategory(v as SupplyCategory)} options={categoryOptions} />
        </Field>
        <Field label="Restock At">
          <Select value={threshold} onValueChange={setThreshold} options={thresholdOptions(item.thresholdPct)} />
        </Field>
      </div>
      <ErrorAlert error={save.error} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="danger" size="sm" onClick={() => setConfirmRemove(true)}>
          Stop Tracking
        </Button>
        <span className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit" size="sm" loading={save.isPending} disabled={!name.trim() || clash}>
            Save
          </Button>
        </span>
      </div>
      <ConfirmDialog
        open={confirmRemove}
        onOpenChange={setConfirmRemove}
        title={`Stop Tracking ${supplyName(item.name)}?`}
        description="It leaves the list for everyone. Its past readings are kept."
        confirmLabel="Stop Tracking"
        destructive
        pending={remove.isPending}
        error={remove.error}
        onConfirm={() => remove.mutate()}
      />
    </form>
  );
}

/** First visit (admin): the common supplies, ticked, added in one go. Untick what the property doesn't keep. */
function StarterSetup({ propertyId }: { propertyId: string }) {
  const api = useApi();
  const qc = useQueryClient();
  const common = suggestedSupplies([]);
  const [picked, setPicked] = useState(() => new Set(common.map((s) => s.name)));
  const create = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/properties/{id}/supplies/bulk', {
          params: { path: { id: propertyId } },
          body: { items: common.filter((s) => picked.has(s.name)).map((s) => ({ ...s, thresholdPct: 25 })) },
        }),
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['supplies'] }),
  });
  const toggle = (name: string, on: boolean) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (on) next.add(name);
      else next.delete(name);
      return next;
    });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-4">
        <SuppliesIllustration className="shrink-0" />
        <div>
          <p className="font-semibold text-ink">Set up this property’s supplies</p>
          <p className="mt-0.5 text-sm text-muted">
            Cleaners mark how full each one is. When something reaches its restock point (25% to start), you and the
            owners are told. Untick anything this property doesn’t keep; you can add others after.
          </p>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 @xl/content:grid-cols-2 @4xl/content:grid-cols-3">
        {groupByCategory(common.map((s, position) => ({ ...s, position }))).map((group) => (
          <fieldset key={group.category}>
            <legend className="mb-1.5 text-xs font-semibold tracking-[0.08em] text-muted uppercase">
              {group.label}
            </legend>
            <div className="flex flex-col">
              {group.items.map((s) => (
                <label key={s.name} className="flex min-h-10 items-center gap-3 rounded-control-sm px-1 text-sm">
                  <input
                    type="checkbox"
                    checked={picked.has(s.name)}
                    onChange={(e) => toggle(s.name, e.target.checked)}
                    className="size-4 accent-primary"
                  />
                  {supplyName(s.name)}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <ErrorAlert error={create.error} />
      <div>
        <Button onClick={() => create.mutate()} loading={create.isPending} disabled={picked.size === 0}>
          Add {picked.size} {picked.size === 1 ? 'Supply' : 'Supplies'}
        </Button>
      </div>
    </div>
  );
}

function HistoryDialog({
  item,
  open,
  onOpenChange,
}: {
  item: SupplyItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const history = useQuery(queries.supplyHistory(useApi(), item.id));
  let body: ReactNode;
  if (history.error) body = <ErrorAlert error={history.error} />;
  else if (!history.data) body = <Skeleton className="h-32" />;
  else if (history.data.items.length === 0) body = <p className="text-sm text-muted">Not checked yet.</p>;
  else {
    body = (
      <ol className="flex flex-col divide-y divide-line-soft">
        {history.data.items.map((r) => (
          <li key={r.id} className="flex items-start justify-between gap-4 py-3 text-sm">
            <span className="min-w-0">
              <span className="block font-semibold text-ink">{levelText(r.levelPct)}</span>
              <span className="text-muted">
                {r.reportedBy.firstName} {r.reportedBy.lastName}
              </span>
              {r.note && <span className="mt-1 block text-ink">“{r.note}”</span>}
            </span>
            <time dateTime={r.reportedAt} className="shrink-0 text-muted">
              {new Date(r.reportedAt).toLocaleString('en-CA', {
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              })}
            </time>
          </li>
        ))}
      </ol>
    );
  }
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={
        <span className="flex items-center gap-2">
          <History aria-hidden className="size-5 text-muted" /> {supplyName(item.name)}
        </span>
      }
      description="Every check, newest first."
    >
      {body}
    </Dialog>
  );
}
