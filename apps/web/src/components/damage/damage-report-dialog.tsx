import { useId, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { unwrap } from '@truhost/api-client';
import {
  DAMAGE_SEVERITY_LABELS,
  DAMAGE_STATUS_LABELS,
  type DamageReportDetail,
  type SetDamageStatus,
} from '@truhost/shared';
import { Archive, ArchiveRestore, Camera, ExternalLink, Trash2 } from 'lucide-react';
import { useApi } from '../../lib/api-context';
import { cx } from '../../lib/cx';
import { claimWindow, damageTimeline, SEVERITY_TONE, STATUS_TONE } from '../../lib/damage';
import { addDamagePhoto, DAMAGE_PHOTO_ACCEPT } from '../../lib/damage-photo';
import { todayIso } from '../../lib/dates';
import { channelLabel } from '../../lib/format';
import { formatCents } from '../../lib/money';
import { shortDate } from '../../lib/months';
import { queries } from '../../lib/queries';
import { ErrorAlert } from '../ui/alert';
import { Button } from '../ui/button';
import { Dialog } from '../ui/dialog';
import { Field } from '../ui/field';
import { Input, Textarea } from '../ui/input';
import { Pill } from '../ui/pill';
import { Skeleton } from '../ui/skeleton';

/** A part's heading inside the report: bold ink, so it reads apart from what's under it. */
const HEADING = 'text-sm font-bold text-ink';

const when = (iso: string) =>
  new Date(iso).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' });

/**
 * One damage report, under its property's name with the status and severity beside it (outlined pills): its photos
 * (each opens full size), what's damaged and the description, the facts, the claim window, and where it stands. Every
 * part has a bold Title Case heading. It is laid out to fit a laptop screen without scrolling: small photo tiles with
^ * "Add Photos" as the last tile, the facts three across, and the admin's next step without hint lines. What the
 * caller can do comes from the API (`can`): add photos, send or delete a draft, or (admins) move it on and delete it
 * once it is resolved.
 */
export function DamageReportDialog({
  reportId,
  open,
  onOpenChange,
  owner = false,
}: {
  reportId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The owner portal: read through the owner API (read-only, as any owner sees it). */
  owner?: boolean;
}) {
  const api = useApi();
  const report = useQuery({
    ...(owner ? queries.ownerDamageReport(api, reportId) : queries.damageReport(api, reportId)),
    enabled: open,
  });
  const r = report.data;
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      title={r ? r.property.name : 'Damage Report'}
      titleAside={
        r && (
          <span className="flex flex-wrap gap-1.5">
            <Pill tone={STATUS_TONE[r.status]}>{DAMAGE_STATUS_LABELS[r.status]}</Pill>
            <Pill tone={SEVERITY_TONE[r.severity]}>{DAMAGE_SEVERITY_LABELS[r.severity]}</Pill>
            {r.archivedAt && <Pill tone="neutral">Archived</Pill>}
          </span>
        )
      }
      description={r ? `Damage report · found ${shortDate(r.discoveredOn)}` : undefined}
    >
      {report.error ? (
        <ErrorAlert error={report.error} />
      ) : !r ? (
        <div className="flex flex-col gap-3" role="status" aria-label="Loading the report">
          <Skeleton className="h-28" />
          <Skeleton className="h-40" />
        </div>
      ) : (
        <ReportBody report={r} owner={owner} onDeleted={() => onOpenChange(false)} />
      )}
    </Dialog>
  );
}

function ReportBody({
  report: r,
  owner,
  onDeleted,
}: {
  report: DamageReportDetail;
  owner: boolean;
  onDeleted: () => void;
}) {
  const window = claimWindow(r, todayIso());
  return (
    <div className="@container/content flex flex-col gap-4">
      {window && r.claimDeadline && (
        <p
          className={cx(
            'rounded-inner px-4 py-2.5 text-sm',
            window.closed
              ? 'bg-ground text-muted'
              : window.urgent && !owner
                ? 'bg-danger-tint text-danger-deep'
                : 'bg-amber-tint text-amber-deep',
          )}
        >
          {window.closed ? (
            <>The AirCover claim window closed on {shortDate(r.claimDeadline)}.</>
          ) : owner ? (
            // Owners: TruHost files the claim; they just see when it's due.
            <>TruHost files the AirCover claim for you by {shortDate(r.claimDeadline)} (14 days after checkout).</>
          ) : (
            <>
              <strong>{window.label}.</strong> File the AirCover claim by {shortDate(r.claimDeadline)} (14 days after
              checkout).
            </>
          )}
        </p>
      )}

      <Photos report={r} />

      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm @md/content:grid-cols-3">
        <Fact label="What’s Damaged" wide>
          {r.title}
        </Fact>
        <Fact label="Description" wide>
          <span className="whitespace-pre-line">{r.description}</span>
        </Fact>
        <Fact label="Found On">{shortDate(r.discoveredOn)}</Fact>
        <Fact label="Where">{r.room?.displayName ?? 'Not a particular room'}</Fact>
        <Fact label="Estimated Cost">{r.estimatedCostCents === null ? '—' : formatCents(r.estimatedCostCents)}</Fact>
        <Fact label="The Stay" span={2}>
          {r.booking
            ? `${r.booking.guestName ?? 'Guest'} · ${shortDate(r.booking.checkInDate)} → ${shortDate(r.booking.checkOutDate)} · ${channelLabel(r.booking.channel)}`
            : 'Not linked to a stay'}
        </Fact>
        <Fact label="Reported By">
          {r.reportedBy.firstName} {r.reportedBy.lastName}
          {r.submittedAt ? `, ${when(r.submittedAt)}` : ' (draft)'}
        </Fact>
        {r.claimReference && <Fact label="Claim Reference">{r.claimReference}</Fact>}
      </dl>

      {r.status !== 'DRAFT' && (
        <ol aria-label="Progress" className="flex flex-col gap-0 @md/content:flex-row @md/content:gap-2">
          {damageTimeline(r).map((s, i) => (
            <li key={s.key} className="flex flex-1 items-center gap-2.5">
              <span
                aria-hidden
                className={cx(
                  'grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold',
                  s.at ? 'bg-sky-mid text-white' : 'bg-line-soft text-muted',
                )}
              >
                {i + 1}
              </span>
              <span className="min-w-0">
                <span className={cx('block text-sm font-bold', s.at ? 'text-ink' : 'text-muted')}>{s.label}</span>
                <span className="block text-xs text-muted">{s.at ? when(s.at) : 'Not yet'}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
      {r.resolutionNote && (
        <p className="rounded-inner bg-sky-tint/50 px-4 py-2.5 text-sm text-sky-deep">{r.resolutionNote}</p>
      )}

      {r.status === 'DRAFT' && (r.can.submit || r.can.delete) && <SendDraft report={r} onDeleted={onDeleted} />}
      {r.can.manage && r.status !== 'DRAFT' && r.status !== 'RESOLVED' && <NextStep report={r} />}
      {r.status === 'RESOLVED' && r.can.delete && <DeleteResolved report={r} onDeleted={onDeleted} />}
      {r.can.archive && <ArchiveReport report={r} />}
    </div>
  );
}

/** A heading (bold, Title Case) and what it says. `wide` takes the whole row; `span={2}` two of its three columns. */
function Fact({
  label,
  wide = false,
  span,
  children,
}: {
  label: string;
  wide?: boolean;
  span?: 2;
  children: ReactNode;
}) {
  return (
    <div className={cx('min-w-0', wide && '@md/content:col-span-3', span === 2 && '@md/content:col-span-2')}>
      <dt className={HEADING}>{label}</dt>
      <dd className="mt-0.5 text-ink">{children}</dd>
    </div>
  );
}

/**
 * The report's photos as a row of small tiles (each opens full size), with "Add Photos" as the last tile for whoever
 * may add them: each chosen photo is uploaded and attached in turn, straight away.
 */
function Photos({ report }: { report: DamageReportDetail }) {
  const api = useApi();
  const qc = useQueryClient();
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const add = async (files: File[]) => {
    setError(null);
    try {
      for (const [i, file] of files.entries()) {
        setProgress(`Uploading photo ${i + 1} of ${files.length}…`);
        await addDamagePhoto(api, { id: report.id, propertyId: report.property.id }, file);
      }
    } catch (e) {
      setError(e);
    } finally {
      setProgress(null);
      await qc.invalidateQueries({ queryKey: ['damage'] });
    }
  };
  return (
    <section aria-label="Photos" className="flex flex-col gap-2">
      <ul className="flex flex-wrap items-center gap-2">
        {report.photos.map((p, i) => (
          <li key={p.id}>
            <a
              href={p.url}
              target="_blank"
              rel="noreferrer"
              className="group relative block size-24 overflow-hidden rounded-inner bg-ground"
              aria-label={`Open photo ${i + 1} full size`}
            >
              <img
                src={p.thumbUrl}
                alt=""
                className="size-full object-cover transition-transform group-hover:scale-[1.03]"
              />
              <ExternalLink
                aria-hidden
                className="absolute right-1.5 bottom-1.5 size-6 rounded-full bg-white/85 p-1 text-ink opacity-0 transition-opacity group-hover:opacity-100"
              />
            </a>
          </li>
        ))}
        {report.can.addPhotos && (
          <li>
            <label
              className={cx(
                'flex size-24 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-inner border-[1.5px] border-dashed border-line text-xs font-semibold text-ink transition-colors',
                'hover:border-primary hover:bg-primary-tint hover:text-primary focus-within:border-primary focus-within:text-primary',
                progress && 'pointer-events-none opacity-60',
              )}
            >
              <Camera aria-hidden className="size-5" /> Add Photos
              <input
                type="file"
                accept={DAMAGE_PHOTO_ACCEPT}
                multiple
                className="sr-only"
                disabled={progress !== null}
                onChange={(e) => {
                  const files = [...(e.target.files ?? [])];
                  e.target.value = '';
                  if (files.length) void add(files);
                }}
              />
            </label>
          </li>
        )}
        {report.photos.length === 0 && <li className="px-2 text-sm text-muted">No photos yet.</li>}
      </ul>
      {progress && (
        <p role="status" className="text-sm text-muted">
          {progress}
        </p>
      )}
      <ErrorAlert error={error} />
    </section>
  );
}

/** A draft (e.g. one whose sending was interrupted): send it once it has a photo, or delete it. */
function SendDraft({ report, onDeleted }: { report: DamageReportDetail; onDeleted: () => void }) {
  const api = useApi();
  const qc = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const remove = useDeleteReport(report.id, onDeleted);
  const send = useMutation({
    mutationFn: () => unwrap(api.POST('/v1/damage-reports/{id}/submit', { params: { path: { id: report.id } } })),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ['damage'] }),
        qc.invalidateQueries({ queryKey: ['me', 'notifications'] }),
      ]),
  });
  return (
    <div className="flex flex-col gap-2 rounded-inner border border-dashed border-line p-4">
      <p className="text-sm text-ink">
        This is still a draft: only you and TruHost can see it.{' '}
        {report.photoCount === 0 ? 'Add a photo, then send it.' : 'Send it to tell TruHost and the owner.'}
      </p>
      <ErrorAlert error={send.error ?? remove.error} />
      {confirming ? (
        <div role="group" aria-label="Delete this draft?" className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-ink">Delete this draft? It can’t be brought back.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="danger-solid" onClick={() => remove.mutate()} loading={remove.isPending}>
              Delete Draft
            </Button>
            <Button variant="secondary" onClick={() => setConfirming(false)} disabled={remove.isPending}>
              Keep Draft
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {report.can.submit && (
            <Button onClick={() => send.mutate()} loading={send.isPending} disabled={report.photoCount === 0}>
              Send Report
            </Button>
          )}
          {report.can.delete && (
            <Button variant="danger" onClick={() => setConfirming(true)} disabled={send.isPending}>
              <Trash2 aria-hidden className="size-4" /> Delete Draft
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

/** Deleting a report (an unsent one, or a resolved one for admins): it leaves every list, here and in the portals. */
function useDeleteReport(id: string, onDeleted: () => void) {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(api.DELETE('/v1/damage-reports/{id}', { params: { path: { id } } })),
    onSuccess: () => {
      // Closed first, so the lists refresh without this report being asked for again.
      onDeleted();
      return Promise.all([
        qc.invalidateQueries({ queryKey: ['damage'] }),
        qc.invalidateQueries({ queryKey: ['cleans'] }),
        qc.invalidateQueries({ queryKey: ['owner', 'damage'] }),
      ]);
    },
  });
}

/**
 * Admins: a resolved report can be deleted. It then leaves every list, for the owner and the cleaner too, so it asks
 * first. A report that is still open has no Delete: it has to be resolved first.
 */
function DeleteResolved({ report, onDeleted }: { report: DamageReportDetail; onDeleted: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const remove = useDeleteReport(report.id, onDeleted);
  return (
    <div className="flex flex-col gap-2 border-t border-line-soft pt-4">
      <ErrorAlert error={remove.error} />
      {confirming ? (
        <div role="group" aria-label="Delete this report?" className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-ink">Delete this report?</p>
          <p className="text-sm text-muted">
            It leaves every list, for the owner and the cleaner too, and can’t be brought back. Its record and photos
            stay on file.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="danger-solid" onClick={() => remove.mutate()} loading={remove.isPending}>
              Delete Report
            </Button>
            <Button variant="secondary" onClick={() => setConfirming(false)} disabled={remove.isPending}>
              Keep Report
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted">Resolved: nothing more to do on this report.</p>
          <Button variant="danger" size="sm" onClick={() => setConfirming(true)}>
            <Trash2 aria-hidden className="size-4" /> Delete Report
          </Button>
        </div>
      )}
    </div>
  );
}

/**
 * Admins: put a sent report away (out of every list, under Archived on the Damage page), or bring it back. It stays
 * as it was, so nothing is asked first; the dialog stays open on it, with Unarchive to undo.
 */
function ArchiveReport({ report }: { report: DamageReportDetail }) {
  const api = useApi();
  const qc = useQueryClient();
  const archived = report.archivedAt !== null;
  const toggle = useMutation({
    mutationFn: () => {
      const params = { params: { path: { id: report.id } } };
      return unwrap(
        archived
          ? api.POST('/v1/damage-reports/{id}/unarchive', params)
          : api.POST('/v1/damage-reports/{id}/archive', params),
      );
    },
    onSuccess: (next) => {
      qc.setQueryData(queries.damageReport(api, report.id).queryKey, next);
      return Promise.all([
        qc.invalidateQueries({ queryKey: ['damage', 'all'] }),
        qc.invalidateQueries({ queryKey: ['damage', 'property'] }),
        qc.invalidateQueries({ queryKey: ['owner', 'damage'] }),
      ]);
    },
  });
  return (
    <div className="flex flex-col gap-2 border-t border-line-soft pt-4">
      <ErrorAlert error={toggle.error} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">
          {archived
            ? `Archived ${when(report.archivedAt!)}. It’s out of every list, and under Archived on the Damage page.`
            : 'Done with it for now? Archive it to take it out of the lists. You can unarchive it any time.'}
        </p>
        <Button variant="secondary" size="sm" onClick={() => toggle.mutate()} loading={toggle.isPending}>
          {archived ? (
            <>
              <ArchiveRestore aria-hidden className="size-4" /> Unarchive
            </>
          ) : (
            <>
              <Archive aria-hidden className="size-4" /> Archive
            </>
          )}
        </Button>
      </div>
    </div>
  );
}

/** Admins: the report's next step (acknowledge, claim filed with its reference, resolved with a note). */
function NextStep({ report }: { report: DamageReportDetail }) {
  const api = useApi();
  const qc = useQueryClient();
  const [reference, setReference] = useState(report.claimReference ?? '');
  const [note, setNote] = useState('');
  const move = useMutation({
    mutationFn: (body: SetDamageStatus) =>
      unwrap(api.POST('/v1/damage-reports/{id}/status', { params: { path: { id: report.id } }, body })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['damage'] }),
  });
  const claimed = report.status === 'CLAIM_FILED';
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3 rounded-inner border-[1.5px] border-primary bg-surface p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="min-w-0">
          <h3 id={headingId} className="font-display text-lg leading-tight font-semibold tracking-[-0.01em] text-ink">
            Next Step
          </h3>
          {report.status === 'SUBMITTED' && (
            <p className="mt-0.5 text-sm text-muted">Let the reporter know it’s been seen.</p>
          )}
        </div>
        {report.status === 'SUBMITTED' && (
          <Button variant="secondary" onClick={() => move.mutate({ status: 'ACKNOWLEDGED' })} loading={move.isPending}>
            Acknowledge
          </Button>
        )}
      </div>
      {!claimed && (
        <div className="grid grid-cols-1 gap-3 @md/content:grid-cols-[minmax(0,1fr)_auto] @md/content:items-end">
          <Field label={<span className="font-bold">Claim Reference</span>}>
            <Input
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              maxLength={120}
              placeholder="The case number from Airbnb, Vrbo or the booking site"
            />
          </Field>
          <Button
            variant="secondary"
            loading={move.isPending}
            onClick={() => move.mutate({ status: 'CLAIM_FILED', claimReference: reference.trim() || null })}
          >
            Mark Claim Filed
          </Button>
        </div>
      )}
      <div className="grid grid-cols-1 gap-3 @md/content:grid-cols-[minmax(0,1fr)_auto] @md/content:items-end">
        <Field label={<span className="font-bold">How It Ended</span>}>
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            maxLength={2000}
            placeholder="e.g. what the claim paid, or that it was repaired at cost"
          />
        </Field>
        <Button
          loading={move.isPending}
          onClick={() => move.mutate({ status: 'RESOLVED', resolutionNote: note.trim() || null })}
        >
          Resolve
        </Button>
      </div>
      <ErrorAlert error={move.error} />
    </section>
  );
}
