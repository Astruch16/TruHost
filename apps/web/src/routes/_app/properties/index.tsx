import { useState, type ReactNode } from 'react';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { Plus } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { AddPropertyTile } from '../../../components/properties/add-property-tile';
import { MyPropertyCard, MyPropertyCardSkeleton } from '../../../components/properties/my-property-card';
import { MyPropertyFeature } from '../../../components/properties/my-property-feature';
import { PropertyDialog } from '../../../components/property-dialog';
import { Button } from '../../../components/ui/button';
import { LoadError } from '../../../components/ui/alert';
import { EmptyState } from '../../../components/ui/empty-state';
import { PageHeader } from '../../../components/ui/page-header';
import { useApi } from '../../../lib/api-context';
import { isAdmin } from '../../../lib/access';
import { myProperties, type MyProperty } from '../../../lib/my-properties';
import { queries } from '../../../lib/queries';
import { Lingering } from '../../../components/ui/lingering';

/**
 * Owner/cleaner landing: the properties this person holds a membership on (admins included). One or two get a wide
 * feature card each (photo beside details) so the page isn't a lone card in a sea of space, with an "Add another
 * property" banner under them for admins; three or more are a grid of photo cards. Someone who owns some and cleans
 * others sees them in two groups. Admins can add one of their own properties here (they become its owner) and edit
 * them; owners and cleaners can't add or edit properties (the API enforces it).
 */
export const Route = createFileRoute('/_app/properties/')({
  component: MyProperties,
});

const GRID = 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,19rem),1fr))] gap-5';
/** Up to this many properties, each gets a feature card rather than a grid card. */
const FEATURE_MAX = 2;

function MyProperties() {
  const api = useApi();
  const me = useQuery(queries.me(api));
  const properties = useQuery({ ...queries.properties(api), enabled: me.isSuccess });
  const error = me.error ?? properties.error;
  const loading = !me.data || !properties.data;
  const { owned, cleaned } = loading ? { owned: [], cleaned: [] } : myProperties(me.data, properties.data.items);
  const total = owned.length + cleaned.length;
  const feature = total <= FEATURE_MAX;
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<MyProperty['property'] | null>(null);
  const canAdd = me.data ? isAdmin(me.data) : false;
  const addButton = canAdd ? (
    <Button onClick={() => setAdding(true)}>
      <Plus aria-hidden className="size-4" /> Add Property
    </Button>
  ) : null;

  return (
    <>
      <PageHeader
        title="My Properties"
        description={loading || total === 0 ? undefined : describe(owned.length, cleaned.length)}
        actions={total > 0 ? addButton : null}
      />
      {error ? (
        <LoadError
          what="your properties"
          onRetry={() => void Promise.all([me.refetch(), properties.refetch()])}
          retrying={me.isFetching || properties.isFetching}
        />
      ) : loading ? (
        <div className={GRID} role="status" aria-label="Loading your properties">
          {[0, 1, 2].map((i) => (
            <MyPropertyCardSkeleton key={i} />
          ))}
        </div>
      ) : total === 0 ? (
        canAdd ? (
          <EmptyState title="None of your own properties yet" action={addButton}>
            Add a property you own and it appears here, with its figures, stays and expenses.
          </EmptyState>
        ) : (
          <EmptyState title="No properties yet">A TruHost admin will add you to a property.</EmptyState>
        )
      ) : (
        <div className="flex flex-col gap-5">
          {owned.length > 0 && cleaned.length > 0 ? (
            <div className="flex flex-col gap-10">
              <Group
                title="Properties You Own"
                items={owned}
                feature={feature}
                onEdit={canAdd ? setEditing : undefined}
              />
              <Group
                title="Properties You Clean"
                items={cleaned}
                feature={feature}
                onEdit={canAdd ? setEditing : undefined}
              />
            </div>
          ) : (
            <Cards items={owned.length ? owned : cleaned} feature={feature} onEdit={canAdd ? setEditing : undefined} />
          )}
          {canAdd && feature && <AddPropertyTile onClick={() => setAdding(true)} />}
        </div>
      )}
      {canAdd && (
        <PropertyDialog
          open={adding}
          onOpenChange={setAdding}
          ownedByMe
          onCreated={(p) => void navigate({ to: '/properties/$propertyId', params: { propertyId: p.id } })}
        />
      )}
      <Lingering value={canAdd && editing}>
        {(property, open) => (
          <PropertyDialog property={property} open={open} onOpenChange={(o) => !o && setEditing(null)} />
        )}
      </Lingering>
    </>
  );
}

function describe(owned: number, cleaned: number): string {
  const n = (count: number) => `${count} propert${count === 1 ? 'y' : 'ies'}`;
  if (owned && cleaned) return `You own ${n(owned)} and clean ${n(cleaned)}.`;
  return owned ? `You own ${n(owned)} with TruHost.` : `You clean ${n(cleaned)} for TruHost.`;
}

type OnEdit = ((property: MyProperty['property']) => void) | undefined;

type CardsProps = { items: MyProperty[]; feature: boolean; onEdit: OnEdit };

function Group({ title, ...cards }: CardsProps & { title: string }): ReactNode {
  return (
    <section aria-label={title} className="flex flex-col gap-4">
      <h2 className="text-sm font-semibold tracking-[0.08em] text-muted uppercase">{title}</h2>
      <Cards {...cards} />
    </section>
  );
}

function Cards({ items, feature, onEdit }: CardsProps) {
  const Card = feature ? MyPropertyFeature : MyPropertyCard;
  return (
    <ul className={feature ? 'flex flex-col gap-5' : GRID}>
      {items.map((item) => (
        <li key={item.property.id}>
          <Card item={item} onEdit={onEdit && (() => onEdit(item.property))} />
        </li>
      ))}
    </ul>
  );
}
