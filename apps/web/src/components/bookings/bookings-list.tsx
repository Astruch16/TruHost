import { useState } from 'react';
import { Pencil, Plus, XCircle } from 'lucide-react';
import type { Booking } from '../../lib/api-types';
import {
  BOOKING_FILTERS,
  FILTER_LABELS,
  filterCounts,
  matchesFilter,
  PHASE_LABELS,
  stayPhase,
  type BookingFilter,
} from '../../lib/bookings';
import { cx } from '../../lib/cx';
import { kindLabel } from '../../lib/format';
import { formatCents } from '../../lib/money';
import { monthLabel, shortDate } from '../../lib/months';
import { updatingStyles, type PillTone } from '../../lib/styles';
import { AnimatedHeight } from '../ui/animated-height';
import { Button } from '../ui/button';
import { Pill } from '../ui/pill';
import { PillTabs } from '../ui/pill-tabs';
import { PropertyDot } from '../ui/property-dot';
import { Table, TableState, TBody, Td, Th, THead, Tr } from '../ui/table';
import { ChannelPill, DateBadge, GuestAvatar } from './booking-parts';

const money = (cents: number | null | undefined) => (cents == null ? '—' : formatCents(cents));
const PHASE_TONE = { UPCOMING: 'blue', IN_HOUSE: 'sky', CHECKED_OUT: 'neutral' } as const satisfies Record<
  string,
  PillTone
>;

/**
 * The month's bookings: a sliding filter with counts, then each stay on one tidy row: its dates, the guest and where
 * they booked, the property (with its colour, when several are in view), the money, and where the stay stands
 * (upcoming, in house, checked out, cancelled). A stay with no payout yet shows one "Add payout" button in place of
 * three empty money cells, and an owner stay or block says "No payout" there. The columns have set widths, so
 * switching filters never moves them; rows that stay keep their place and new ones fade in.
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
  /** The property's colour (lib/cleans.ts `propertyColors`), for the bead beside its name. */
  propertyColor?: (propertyId: string) => string | undefined;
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
  const columns = propertyName ? 8 : 7;
  return (
    <div className="flex flex-col gap-4">
      {!loading && !error && (
        <PillTabs label="Show" options={options} value={filter} onChange={setFilter} className="self-start" />
      )}
      {/* Like the dashboard's and Expenses' switches: the pill slides, new rows fade in and the list's height glides. */}
      <AnimatedHeight>
        {/*
          Fixed layout, so the columns never depend on which rows are showing. Dates, the money, Status and the actions
          have set widths; Guest and Property split the rest evenly. Below the minimum width the table scrolls sideways.
        */}
        <Table
          aria-busy={updating || undefined}
          className={cx(updatingStyles(updating), 'table-fixed', propertyName ? 'min-w-[76rem]' : 'min-w-[64rem]')}
        >
          <THead>
            <tr>
              <Th className="w-[13.5rem]">Dates</Th>
              <Th>Guest</Th>
              {propertyName && <Th>Property</Th>}
              <Th align="right" className="w-28">
                Payout
              </Th>
              <Th align="right" className="w-28">
                Cleaning fee
              </Th>
              <Th align="right" className="w-28">
                Owner gross
              </Th>
              <Th className="w-[11rem] pl-6">Status</Th>
              <Th align="right" className="w-24">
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
              return (
                <Tr
                  key={b.id}
                  interactive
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
                      <span className="flex min-w-0 flex-col items-start gap-1">
                        <span className={cx('max-w-full truncate font-semibold', !cancelled && 'text-ink')}>
                          {guest ? (b.guestName ?? 'Guest') : kindLabel(b.kind)}
                        </span>
                        {guest && <ChannelPill booking={b} />}
                      </span>
                    </span>
                  </Td>
                  {propertyName && (
                    <Td>
                      <span className="flex min-w-0 items-center gap-2">
                        {color && <PropertyDot color={color} />}
                        <span className={cx('truncate font-semibold', !cancelled && 'text-ink')}>
                          {propertyName(b.propertyId)}
                        </span>
                      </span>
                    </Td>
                  )}
                  {needsPayout ? (
                    // Nothing to show in three money cells yet: one clear thing to do instead.
                    <Td colSpan={3} align="right">
                      <span className="flex items-center justify-end gap-3">
                        <span className="text-xs font-semibold text-amber-deep">Waiting on payout</span>
                        <Button size="sm" onClick={() => onEdit(b)}>
                          <Plus aria-hidden className="size-3.5" /> Add payout
                        </Button>
                      </span>
                    </Td>
                  ) : noPayout ? (
                    <Td colSpan={3} align="right" className="text-xs text-muted">
                      No payout
                    </Td>
                  ) : (
                    <>
                      <Td align="right" className="figure">
                        {money(b.payoutCents)}
                      </Td>
                      <Td align="right" className="figure">
                        {money(b.guestCleaningFeeCents)}
                      </Td>
                      <Td align="right" className={cx('figure font-semibold', !cancelled && 'text-ink')}>
                        {money(b.ownerGrossCents)}
                      </Td>
                    </>
                  )}
                  <Td className="pl-6">
                    <span className="flex flex-wrap gap-1.5">
                      {cancelled ? (
                        <Pill tone="neutral">Cancelled</Pill>
                      ) : (
                        <Pill tone={PHASE_TONE[phase]}>{PHASE_LABELS[phase]}</Pill>
                      )}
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
      </AnimatedHeight>
    </div>
  );
}
