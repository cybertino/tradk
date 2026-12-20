import {
  ErrorMessage,
  PageActions,
  PageTitle,
  Sortable,
  SortableItem,
  useAction,
  useForm,
} from '@tradk/admin-react';
import { Card } from '@tradk/admin-react/primitives';
import type { ComponentType } from 'react';

import { AddButton } from '../../../components/AddButton.js';
import { useReorder } from '../../../hooks/useReorder.js';
import type { ShopAdminRoutes } from '../../../routes.js';
import type { BaseListedFacet } from '../facet.types.js';

interface FacetListProps {
  facets: BaseListedFacet[];
  route: ShopAdminRoutes['reorderFacets'];
  path: string;
  Card: ComponentType<{ facet: BaseListedFacet }>;
}

/** All facets, in the order the shop has them. It's saved when a row is dropped. */
export function FacetList({
  facets,
  route,
  path,
  Card: FacetCard,
}: FacetListProps) {
  const { run } = useAction(route);
  const { errors, fail, reset } = useForm();

  const { items, move } = useReorder(facets, async (ids) => {
    const [, error] = await run({ body: { ids } });

    if (error) {
      fail(error);
    } else {
      reset();
    }
  });

  return (
    <>
      <PageTitle>Facets</PageTitle>

      <PageActions>
        <AddButton path={`${path}/new`}>Add facet</AddButton>
      </PageActions>

      {errors.form && <ErrorMessage message={errors.form} />}

      {items.length === 0 ? (
        <p className="p-4 text-muted-foreground">
          No facets yet. They describe products, so that the shop can be
          filtered by them, e.g. by material or brand.
        </p>
      ) : (
        <Card className="divide-y p-0">
          <Sortable count={items.length} onMove={move}>
            {items.map((facet, i) => (
              <SortableItem key={facet.id} index={i} label={facet.name}>
                <FacetCard facet={facet} />
              </SortableItem>
            ))}
          </Sortable>
        </Card>
      )}
    </>
  );
}
