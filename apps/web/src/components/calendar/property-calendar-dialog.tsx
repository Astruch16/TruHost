import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { Property } from '@truhost/shared';
import { CalendarPlus } from 'lucide-react';
import { useApi } from '../../lib/api-context';
import { todayIso } from '../../lib/dates';
import { usePrefetchAdjacentMonths } from '../../lib/month-prefetch';
import { monthKey, monthLabel, monthRange } from '../../lib/months';
import { queries } from '../../lib/queries';
import { updatingStyles } from '../../lib/styles';
import { BookingDialog } from '../booking-dialog';
import { CalendarLegend, MonthCalendar } from '../dashboard/month-calendar';
import { ErrorAlert } from '../ui/alert';
import { Button } from '../ui/button';
import { Dialog } from '../ui/dialog';
import { MonthStepper } from '../ui/month-stepper';
import { Skeleton } from '../ui/skeleton';

/**
 * One property's calendar in a dialog (from its page): the month's confirmed stays as bars with the guests' names, and
 * check-outs as cleans, for this property only. The stepper moves between months (opening on this one). Clicking a
 * stay opens its details, with a switch to edit it; clicking a free day, or "Add booking", adds one here.
 */
export function PropertyCalendarDialog({
  property,
  open,
  onOpenChange,
}: {
  property: Pick<Property, 'id' | 'name'>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const api = useApi();
  const [month, setMonth] = useState(monthKey);
  // Read only while open; the same cache as the Calendar page's view of this property.
  const bookings = useQuery({ ...queries.bookings(api, monthRange(month), property.id), enabled: open });
  usePrefetchAdjacentMonths(
    month,
    (m) => queries.bookings(api, monthRange(m), property.id),
    open && bookings.isSuccess,
  );
  // The month the stays on screen are for: the previous one while the chosen month loads.
  const [shownMonth, setShownMonth] = useState(month);
  if (bookings.data && !bookings.isPlaceholderData && shownMonth !== month) setShownMonth(month);
  const calendarMonth = bookings.isPlaceholderData ? shownMonth : month;
  const [adding, setAdding] = useState<{ checkInDate?: string } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  const stays = (bookings.data?.items ?? []).filter((b) => b.status === 'CONFIRMED');
  const editing = editingId ? bookings.data?.items.find((b) => b.id === editingId) : undefined;
  const names = new Map([[property.id, property.name]]);
  const list = [{ id: property.id, name: property.name }];

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={onOpenChange}
        size="2xl"
        title={`${property.name} Calendar`}
        description="Bookings at this property only."
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <MonthStepper month={month} onChange={setMonth} />
            <div className="flex flex-wrap items-center gap-3">
              <CalendarLegend month={calendarMonth} stays={stays} />
              <Button size="sm" variant="secondary" onClick={() => setAdding({})}>
                <CalendarPlus aria-hidden className="size-4" /> Add booking
              </Button>
            </div>
          </div>
          {bookings.error ? (
            <ErrorAlert error={bookings.error} />
          ) : !bookings.data ? (
            <Skeleton className="h-[30rem]" />
          ) : (
            <div
              aria-busy={bookings.isPlaceholderData || undefined}
              className={updatingStyles(bookings.isPlaceholderData)}
            >
              {stays.length === 0 && (
                <p className="mb-3 text-sm text-muted">No stays in {monthLabel(calendarMonth)} yet.</p>
              )}
              <MonthCalendar
                month={calendarMonth}
                stays={stays}
                propertyNames={names}
                today={todayIso()}
                showProperty={false}
                onSelect={setEditingId}
                propertyIds={[property.id]}
                onAddBooking={(date) => setAdding({ checkInDate: date })}
              />
            </div>
          )}
        </div>
      </Dialog>
      {adding && (
        <BookingDialog
          open
          onOpenChange={(o) => !o && setAdding(null)}
          properties={list}
          initialPropertyId={property.id}
          initialCheckInDate={adding.checkInDate}
        />
      )}
      {editing && (
        <BookingDialog
          key={editing.id}
          open
          onOpenChange={(o) => !o && setEditingId(null)}
          properties={list}
          booking={editing}
          details
        />
      )}
    </>
  );
}
