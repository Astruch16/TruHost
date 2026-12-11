import { useState } from 'react';
import { Pencil, Plus, XCircle } from 'lucide-react';
import type { Booking } from '../../lib/api-types';
import {
  BOOKING_FILTERS,
  FILTER_LABELS,
  filterCounts,
  matchesFilter,
  stayPhase,
  type BookingFilter,
} from '../../lib/bookings';
import { cx } from '../../lib/cx';
import { kindLabel } from '../../lib/format';
import { formatCents } from '../../lib/money';
import { monthLabel, shortDate } from '../../lib/months';
import { updatingStyles } from '../../lib/styles';
import { AnimatedHeight } from '../ui/animated-height';
import { Button } from '../ui/button';
import { Pill } from '../ui/pill';
import { PillTabs } from '../ui/pill-tabs';
import { PropertyPhoto } from '../ui/property-photo';
import { Table, TableState, TBody, Td, Th, THead, Tr } from '../ui/table';
import { ChannelPill, DateBadge, GuestAvatar, StayStage } from './booking-parts';

/** A money cell with nothing in it yet. */
const NONE = <span className="text-muted/60">—</span>;
const money = (cents: number | null | undefined) => (cents == null ? NONE : formatCents(cents));

/**
 * The month's bookings: a sliding filter with counts, then each stay on one tidy row: its dates, the guest, the
 * platform they booked on, the property (with its colour, when several are in view), the money (each figure centred
 * under its heading), and where the stay stands as a stage bar (upcoming, in house, checked out; cancelled). A stay
 * with no payout yet has "Add payout" and "Waiting on payout" under Payout, and an owner stay or block says "No
 * payout" there. Straight hairlines part the rows; hovering one draws a box round it in its property's colour. The
 * columns have set widths, so switching filters never moves them; rows that stay keep their place and new ones fade
 * in.
 */
export function BookingsList({
  month,
  items,
  loading,
  error,
  updating,
  today,
  propertyName,
  propertyColor,
  propertyPhoto,
  onEdit,
  onCancel,
}: {
  month: string;
  items: Booking[];
  loading: boolean;
  error: unknown;
  /** The list is still the previous month's while this one loads: shown dimmed. */
  updating: boolean;
  today: string;
  /** Shows a Property column (several properties in view). */
  propertyName?: (propertyId: string) => string;
  /** The property's colour (lib/cleans.ts `propertyColors`): the ring round its photo, and the row's hover box. */
  propertyColor?: (propertyId: string) => string | undefined;
  /**
   * The property's picture, shown as a circle beside its name: its card-sized cover photo (signed link, null for
   * none) and its place in the list of properties, which picks the scene that stands in for a missing photo.
   */
  propertyPhoto?: (propertyId: string) => { url: string | null; scene: number } | undefined;
  onEdit: (booking: Booking) => void;
  onCancel: (booking: Booking) => void;
}) {
  const [filter, setFilter] = useState<BookingFilter>('ALL');
  const counts = filterCounts(items, today);
  const shown = items.filter((b) => matchesFilter(b, filter, today));
  // Filters with nothing under them are left out (other than All and the one in use).
  const options = BOOKING_FILTERS.filter((f) => f === 'ALL' || f === filter || counts[f] > 0).map((f) => ({
    key: f,
    label: FILTER_LABELS[f],
    count: counts[f],
  }));
  const columns = propertyName ? 9 : 8;
  return (
    <div className="flex flex-col gap-4">
      {!loading && !error && (
        <PillTabs label="Show" options={options} value={filter} onChange={setFilter} className="self-start" />
      )}
      {/* Like the dashboard's and Expenses' switches: the pill slides, new rows fade in and the list's height glides. */}
      <AnimatedHeight>
        {/*
          Fixed layout, so the columns never depend on which rows are showing. Every column has the width it needs,
          and where the list is wider than that (`--spare`: this box's width past the table's minimum) the spare room
          is shared out: most of it to the money columns and Status, so those sit well apart, some to Guest and
          Platform, and what's left to Property (or to Guest, with one property in view). Below the minimum width the
          table scrolls sideways.
        */}
        <div className="@container">
          <Table
            aria-busy={updating || undefined}
            className={cx(
              updatingStyles(updating),
              'table-fixed',
              // The table reaches 1.5rem past this box (Table's -mx-3), so its minimum is the box's 76.25rem (64.5rem).
              propertyName
                ? 'min-w-[77.75rem] [--spare:max(0px,100cqw-76.25rem)]'
                : 'min-w-[66rem] [--spare:max(0px,100cqw-64.5rem)]',
            )}
          >
            <THead>
              <tr>
                <Th className="w-[12.25rem]">Dates</Th>
                <Th className={propertyName ? 'w-[calc(10rem+var(--spare)*0.1)]' : undefined}>Guest</Th>
                <Th className="w-[calc(7.5rem+var(--spare)*0.06)]">Platform</Th>
                {propertyName && <Th>Property</Th>}
                <Th align="center" className="w-[calc(9rem+var(--spare)*0.14)]">
                  Payout
                </Th>
                <Th align="center" className="w-[calc(6rem+var(--spare)*0.14)]">
                  Cleaning fee
                </Th>
                <Th align="center" className="w-[calc(6.25rem+var(--spare)*0.14)]">
                  Owner gross
                </Th>
                <Th className="w-[calc(8.5rem+var(--spare)*0.1)] pl-5">Status</Th>
                <Th align="right" className="w-[6.75rem]">
                  <span className="sr-only">Actions</span>
                </Th>
              </tr>
            </THead>
            <TBody>
              <TableState
                columns={columns}
                loading={loading}
                error={error}
                empty={!loading && !error && shown.length === 0}
                emptyMessage={`No bookings under “${FILTER_LABELS[filter]}” in ${monthLabel(month)}.`}
              />
              {shown.map((b) => {
                const cancelled = b.status !== 'CONFIRMED';
                const guest = b.kind === 'GUEST';
                const phase = stayPhase(b, today);
                const needsPayout = !cancelled && guest && b.payoutCents == null;
                // Nothing was or will be paid out: an owner stay, a block, or a stay cancelled before any payout.
                const noPayout = !guest || (cancelled && b.payoutCents == null);
                const color = propertyColor?.(b.propertyId);
                const photo = propertyPhoto?.(b.propertyId);
                return (
                  <Tr
                    key={b.id}
                    // Hovering draws a box round the row in its property's colour.
                    outline={color ?? 'var(--color-primary)'}
                    // Rows already showing stay put through a switch; only rows that newly appear fade in (no movement).
                    className={cx('animate-fade-in', cancelled && 'text-muted')}
                  >
                    <Td className="whitespace-nowrap">
                      <span className="flex items-center gap-3">
                        <DateBadge date={b.checkInDate} />
                        <span>
                          <span className={cx('block font-semibold', cancelled ? 'line-through' : 'text-ink')}>
                            {shortDate(b.checkInDate)} → {shortDate(b.checkOutDate)}
                          </span>
                          <span className="block text-xs text-muted">
                            {b.nights} night{b.nights === 1 ? '' : 's'}
                          </span>
                        </span>
                      </span>
                    </Td>
                    <Td>
                      <span className="flex items-center gap-3">
                        <GuestAvatar booking={b} />
                        <span
                          title={guest ? (b.guestName ?? undefined) : undefined}
                          className={cx('min-w-0 truncate font-semibold', !cancelled && 'text-ink')}
                        >
                          {guest ? (b.guestName ?? 'Guest') : kindLabel(b.kind)}
                        </span>
                      </span>
                    </Td>
                    <Td>{guest && <ChannelPill booking={b} />}</Td>
                    {propertyName && (
                      <Td>
                        <span className="flex min-w-0 items-center gap-2.5">
                          <PropertyPhoto
                            // Its ring sits outside the photo: nudged in so the ring lines up with the heading.
                            className="ml-[3px]"
                            url={photo?.url}
                            scene={photo?.scene ?? 0}
                            color={color}
                          />
                          <span
                            title={propertyName(b.propertyId)}
                            className={cx('truncate font-semibold', !cancelled && 'text-ink')}
                          >
                            {propertyName(b.propertyId)}
                          </span>
                        </span>
                      </Td>
                    )}
                    {/* Less padding round the button and its note, so the row stays as tall as the others. */}
                    <Td align="center" className={cx('figure', needsPayout && 'py-2!')}>
                      {needsPayout ? (
                        // Under its heading: the thing to do, and why.
                        <span className="flex flex-col items-center gap-1">
                          <Button size="sm" onClick={() => onEdit(b)}>
                            <Plus aria-hidden className="size-3.5" /> Add Payout
                          </Button>
                          <span className="text-[11px] leading-none font-semibold text-amber-deep">
                            Waiting on payout
                          </span>
                        </span>
                      ) : noPayout ? (
                        <span className="text-xs text-muted">No payout</span>
                      ) : (
                        money(b.payoutCents)
                      )}
                    </Td>
                    <Td align="center" className="figure">
                      {needsPayout || noPayout ? NONE : money(b.guestCleaningFeeCents)}
                    </Td>
                    <Td align="center" className={cx('figure font-semibold', !cancelled && 'text-ink')}>
                      {needsPayout || noPayout ? NONE : money(b.ownerGrossCents)}
                    </Td>
                    <Td className="pl-5">
                      <span className="flex flex-col items-start gap-1.5">
                        <StayStage phase={phase} cancelled={cancelled} />
                        {/* A payout that's in but not complete (no cleaning fee yet); with none, the button says it. */}
                        {!cancelled && guest && !b.complete && !needsPayout && <Pill tone="amber">Payout pending</Pill>}
                      </span>
                    </Td>
                    <Td align="right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="quiet"
                          size="sm"
                          onClick={() => onEdit(b)}
                          aria-label={`Edit booking ${b.checkInDate}`}
                          title="Edit"
                        >
                          <Pencil aria-hidden className="size-4" />
                        </Button>
                        {cancelled ? (
                          // Holds the cancel button's place so the edit buttons stay in one column.
                          <span aria-hidden className="w-10 shrink-0" />
                        ) : (
                          <Button
                            variant="quiet"
                            size="sm"
                            onClick={() => onCancel(b)}
                            aria-label={`Cancel booking ${b.checkInDate}`}
                            title="Cancel booking"
                          >
                            <XCircle aria-hidden className="size-4" />
                          </Button>
                        )}
                      </div>
                    </Td>
                  </Tr>
                );
              })}
            </TBody>
          </Table>
        </div>
      </AnimatedHeight>
    </div>
  );
}
