import { createFileRoute } from '@tanstack/react-router';
import { AdminPropertiesPage } from '../../../../components/properties/admin-properties-page';

export const Route = createFileRoute('/_app/admin/properties/')({
  component: AdminPropertiesPage,
});
