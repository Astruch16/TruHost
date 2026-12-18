import { useQuery } from '@tanstack/react-query';
import { Mail } from 'lucide-react';
import { useApi } from '../../lib/api-context';
import { queries } from '../../lib/queries';
import { Card } from '../ui/card';

/**
 * Questions about their property: an owner's way to write to TruHost (an email to the contact address from
 * GET /v1/config). In Settings, under the section menu.
 */
export function ContactTruHostCard({ className }: { className?: string }) {
  const config = useQuery(queries.config(useApi()));
  return (
    <Card
      title="Questions About Your Property?"
      description="TruHost reads every message."
      tour="owner-contact"
      className={className}
    >
      <a
        href={`mailto:${config.data?.contactEmail ?? ''}?subject=${encodeURIComponent('About my properties')}`}
        className="btn-motion btn-depth relative inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-line bg-surface px-5 text-sm font-semibold text-ink hover:bg-ground active:bg-line-soft"
        aria-disabled={!config.data}
      >
        <Mail aria-hidden className="size-4" /> Message TruHost
      </a>
    </Card>
  );
}
