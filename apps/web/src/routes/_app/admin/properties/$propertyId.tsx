import { useState } from 'react';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Archive, CalendarDays, Pencil, Trash2 } from 'lucide-react';
import { ArchivePropertyDialog } from '../../../../components/archive-property-dialog';
import { PropertyCalendarDialog } from '../../../../components/calendar/property-calendar-dialog';
import { DeletePropertyDialog } from '../../../../components/delete-property-dialog';
import { PropertyDialog } from '../../../../components/property-dialog';
import { AdminPropertySections } from '../../../../components/properties/admin-property-sections';
import { ErrorAlert } from '../../../../components/ui/alert';
import { Button } from '../../../../components/ui/button';
import { PageHeader } from '../../../../components/ui/page-header';
import { Pill } from '../../../../components/ui/pill';
import { LoadingBlock } from '../../../../components/ui/skeleton';
import { useApi } from '../../../../lib/api-context';
import { useProperty } from '../../../../lib/property-query';
import { queries } from '../../../../lib/queries';

export const Route = createFileRoute('/_app/admin/properties/$propertyId')({
  component: AdminProperty,
});

function AdminProperty() {
  const { propertyId } = Route.useParams();
  const api = useApi();
  const [confirmArchive, setConfirmArchive] = useState(false);
  const property = useProperty(propertyId);
  // Its place in the property list picks the illustrated scene shown without a photo, the same one as on its cards.
  const list = useQuery(queries.properties(api));
  const listIndex = list.data?.items.findIndex((x) => x.id === propertyId);
  const sceneIndex = listIndex === undefined ? (list.isError ? 0 : null) : Math.max(listIndex, 0);
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [calendar, setCalendar] = useState(false);

  if (property.error) return <ErrorAlert error={property.error} />;
  if (!property.data) return <LoadingBlock />;
  const p = property.data;

  return (
    <>
      <PageHeader
        eyebrow="Property details"
        title={p.name}
        description={`${p.addressLine1}, ${p.city}`}
        actions={
          <>
            {p.archivedAt && <Pill tone="neutral">Archived</Pill>}
            <Button variant="secondary" onClick={() => setCalendar(true)}>
              <CalendarDays aria-hidden className="size-4" /> Calendar
            </Button>
            <Button variant="secondary" onClick={() => setEditing(true)}>
              <Pencil aria-hidden className="size-4" /> Edit details
            </Button>
            {!p.archivedAt && (
              <Button variant="secondary" onClick={() => setConfirmArchive(true)}>
                <Archive aria-hidden className="size-4" /> Archive
              </Button>
            )}
            <Button variant="danger" onClick={() => setDeleting(true)}>
              <Trash2 aria-hidden className="size-4" /> Delete
            </Button>
          </>
        }
      />
      <ArchivePropertyDialog property={p} open={confirmArchive} onOpenChange={setConfirmArchive} />
      <PropertyDialog property={p} open={editing} onOpenChange={setEditing} />
      {/* Mounted only while open, so it opens on this month each time. */}
      {calendar && <PropertyCalendarDialog property={p} open onOpenChange={setCalendar} />}
      <DeletePropertyDialog
        property={p}
        open={deleting}
        onOpenChange={setDeleting}
        onArchive={() => setConfirmArchive(true)}
        onDeleted={() => void navigate({ to: '/admin/properties', replace: true })}
      />
      <AdminPropertySections property={p} sceneIndex={sceneIndex} onEdit={() => setEditing(true)} />
    </>
  );
}
