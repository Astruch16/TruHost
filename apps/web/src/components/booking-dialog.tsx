import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { unwrap } from '@truhost/api-client';
import type { Booking } from '../lib/api-types';
import { useApi } from '../lib/api-context';
import { fieldErrors } from '../lib/errors';
import { CHANNELS, channelLabel, kindLabel, kindTitle } from '../lib/format';
import { centsToInput, parseDollarsToCents } from '../lib/money';
import { cx } from '../lib/cx';
import { StayDetails } from './bookings/stay-details';
import { AnimatedHeight } from './ui/animated-height';
import { ErrorAlert } from './ui/alert';
import { Button } from './ui/button';
import { Dialog } from './ui/dialog';
import { Field } from './ui/field';
import { DatePicker } from './ui/date-picker';
import { addDays } from '../lib/dates';
import { Input, Textarea } from './ui/input';
import { PillTabs } from './ui/pill-tabs';
import { Select } from './ui/select';

const KINDS = ['GUEST', 'OWNER_STAY', 'BLOCK'] as const;

const PAYOUT_HINT = 'Enter the payout once the channel pays it out. Until then the stay counts as incomplete.';

const VIEWS = [
  { key: 'details', label: 'Details' },
  { key: 'edit', label: 'Edit' },
] as const;

/**
 * Add or edit a booking. Money is typed in dollars and sent as integer cents. With `details` (the calendar), an
 * existing booking opens on a read-only view of the stay and what it earned, with a switch to the edit form; edits in
 * progress survive switching back and forth.
 */
export function BookingDialog({
  open,
  onOpenChange,
  properties,
  initialPropertyId,
  initialCheckInDate,
  booking,
  details = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  properties: { id: string; name: string }[];
  initialPropertyId?: string;
  /** A new booking's check-in, e.g. the day clicked on the calendar. */
  initialCheckInDate?: string;
  /** Present when editing. */
  booking?: Booking;
  /** Open an existing booking on its details, with a Details | Edit switch. */
  details?: boolean;
}) {
  const api = useApi();
  const qc = useQueryClient();
  const editing = Boolean(booking);
  const withDetails = details && booking !== undefined;
  const [view, setView] = useState<'details' | 'edit'>(withDetails ? 'details' : 'edit');
  const showDetails = withDetails && view === 'details';
  const [v, setV] = useState({
    propertyId: booking?.propertyId ?? initialPropertyId ?? properties[0]?.id ?? '',
    kind: booking?.kind ?? ('GUEST' as (typeof KINDS)[number]),
    channel: booking?.channel ?? ('AIRBNB' as (typeof CHANNELS)[number]),
    checkInDate: booking?.checkInDate ?? initialCheckInDate ?? '',
    checkOutDate: booking?.checkOutDate ?? '',
    externalId: booking?.externalId ?? '',
    guestName: booking?.guestName ?? '',
    guestCount: booking?.guestCount?.toString() ?? '',
    payout: booking?.payoutCents != null ? centsToInput(booking.payoutCents) : '',
    cleaningFee: booking?.guestCleaningFeeCents != null ? centsToInput(booking.guestCleaningFeeCents) : '',
    notes: booking?.notes ?? '',
  });
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const set = (key: keyof typeof v) => (e: { target: { value: string } }) => setV({ ...v, [key]: e.target.value });
  const pick = (key: keyof typeof v) => (value: string) => setV({ ...v, [key]: value });
  const isGuest = v.kind === 'GUEST';

  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      editing
        ? unwrap(api.PATCH('/v1/bookings/{id}', { params: { path: { id: booking!.id } }, body: body as never }))
        : unwrap(
            api.POST('/v1/properties/{id}/bookings', { params: { path: { id: v.propertyId } }, body: body as never }),
          ),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['bookings'] });
      onOpenChange(false);
    },
  });
  const errors = { ...fieldErrors(save.error), ...localErrors };

  const money = (input: string, key: string, problems: Record<string, string>) => {
    if (!input.trim()) return null;
    const cents = parseDollarsToCents(input);
    if (cents === null) problems[key] = 'Enter an amount like 450 or 450.50';
    return cents;
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const problems: Record<string, string> = {};
    const payoutCents = isGuest ? money(v.payout, 'payoutCents', problems) : null;
    const guestCleaningFeeCents = isGuest ? money(v.cleaningFee, 'guestCleaningFeeCents', problems) : null;
    setLocalErrors(problems);
    if (Object.keys(problems).length) return;
    const orNull = (s: string) => (s.trim() ? s.trim() : null);
    save.mutate({
      kind: v.kind,
      channel: v.channel,
      checkInDate: v.checkInDate,
      checkOutDate: v.checkOutDate,
      externalId: orNull(v.externalId),
      guestName: isGuest ? orNull(v.guestName) : null,
      guestCount: isGuest && v.guestCount ? Number(v.guestCount) : null,
      payoutCents,
      guestCleaningFeeCents,
      notes: orNull(v.notes),
      ...(editing ? { version: booking!.version } : {}),
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !save.isPending && onOpenChange(next)}
      // With the Details / Edit switch the header stays the same in both views, so switching doesn't shift the dialog;
      // the switch says which view is showing, and the payout hint moves into the form.
      title={
        withDetails
          ? booking!.kind === 'GUEST'
            ? booking!.guestName || 'Guest Stay'
            : kindTitle(booking!.kind)
          : editing
            ? 'Edit Booking'
            : 'Add Booking'
      }
      description={withDetails ? undefined : PAYOUT_HINT}
      size="lg"
    >
      {withDetails && <PillTabs label="View" options={VIEWS} value={view} onChange={setView} className="mb-5 w-fit" />}
      {/* The new view fades in while the dialog's height glides to fit it (both instant under reduced motion). */}
      <AnimatedHeight>
        <div key={view} className={cx(withDetails && 'animate-view-in')}>
          {showDetails ? (
            <>
              <StayDetails
                booking={booking!}
                propertyName={properties.find((p) => p.id === booking!.propertyId)?.name}
              />
              <div className="mt-6 flex justify-end gap-2">
                <Button variant="secondary" onClick={() => onOpenChange(false)}>
                  Close
                </Button>
                <Button onClick={() => setView('edit')}>Edit Booking</Button>
              </div>
            </>
          ) : (
            <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
              {withDetails && <p className="text-sm text-muted sm:col-span-2">{PAYOUT_HINT}</p>}
              {!editing && properties.length > 1 && (
                <Field label="Property" className="sm:col-span-2" required>
                  <Select
                    value={v.propertyId}
                    onValueChange={pick('propertyId')}
                    options={properties.map((p) => ({ value: p.id, label: p.name }))}
                  />
                </Field>
              )}
              <Field label="Type">
                <Select
                  value={v.kind}
                  onValueChange={pick('kind')}
                  options={KINDS.map((k) => ({ value: k, label: kindLabel(k) }))}
                />
              </Field>
              <Field label="Channel" error={errors.channel}>
                <Select
                  value={v.channel}
                  onValueChange={pick('channel')}
                  options={CHANNELS.map((c) => ({ value: c, label: channelLabel(c) }))}
                />
              </Field>
              <Field label="Check-in" error={errors.checkInDate} required>
                <DatePicker
                  value={v.checkInDate}
                  onChange={(checkInDate) =>
                    // Keep check-out after check-in: if the new check-in reaches it, move it to the next day.
                    setV({
                      ...v,
                      checkInDate,
                      checkOutDate:
                        v.checkOutDate && checkInDate && v.checkOutDate <= checkInDate
                          ? addDays(checkInDate, 1)
                          : v.checkOutDate,
                    })
                  }
                  placeholder="Choose check-in"
                />
              </Field>
              <Field label="Check-out" error={errors.checkOutDate} required>
                <DatePicker
                  value={v.checkOutDate}
                  onChange={pick('checkOutDate')}
                  rangeStart={v.checkInDate || undefined}
                  min={v.checkInDate ? addDays(v.checkInDate, 1) : undefined}
                  placeholder="Choose check-out"
                />
              </Field>
              {isGuest && (
                <>
                  <Field
                    label="Payout received ($)"
                    error={errors.payoutCents}
                    hint="After the channel’s fee. Blank if not paid yet."
                  >
                    <Input value={v.payout} onChange={set('payout')} inputMode="decimal" className="figure" />
                  </Field>
                  <Field label="Cleaning fee charged ($)" error={errors.guestCleaningFeeCents} hint="TruHost revenue.">
                    <Input value={v.cleaningFee} onChange={set('cleaningFee')} inputMode="decimal" className="figure" />
                  </Field>
                  <Field label="Guest name" error={errors.guestName}>
                    <Input value={v.guestName} onChange={set('guestName')} autoComplete="off" />
                  </Field>
                  <Field label="Guests" error={errors.guestCount}>
                    <Input
                      type="number"
                      min={1}
                      max={50}
                      value={v.guestCount}
                      onChange={set('guestCount')}
                      className="figure"
                    />
                  </Field>
                </>
              )}
              <Field label="Confirmation code" error={errors.externalId} hint="From the channel, e.g. HM4XYZ…">
                <Input value={v.externalId} onChange={set('externalId')} autoComplete="off" />
              </Field>
              <Field label="Notes" error={errors.notes} className="sm:col-span-2" hint="Admin only.">
                <Textarea value={v.notes} onChange={set('notes')} rows={2} />
              </Field>
              <div className="flex flex-col gap-3 sm:col-span-2">
                <ErrorAlert error={Object.keys(fieldErrors(save.error)).length ? null : save.error} />
                <div className="flex justify-end gap-2">
                  <Button variant="secondary" disabled={save.isPending} onClick={() => onOpenChange(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" loading={save.isPending}>
                    {editing ? 'Save Changes' : 'Add Booking'}
                  </Button>
                </div>
              </div>
            </form>
          )}
        </div>
      </AnimatedHeight>
    </Dialog>
  );
}
