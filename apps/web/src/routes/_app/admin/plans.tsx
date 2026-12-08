import { createFileRoute } from '@tanstack/react-router';
import { PlansPage } from '../../../components/plans/plans-page';

export const Route = createFileRoute('/_app/admin/plans')({
  component: PlansPage,
});
