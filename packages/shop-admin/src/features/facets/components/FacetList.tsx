import {
  ErrorMessage,
  PageActions,
  PageTitle,
  Sortable,
  SortableItem,
  useAction,
  useAdmin,
  useForm,
} from '@tradk/admin-react';
import { Card, cn } from '@tradk/admin-react/primitives';
import type { ComponentType } from 'react';

import { AddButton } from '../../../components/AddButton.js';
import { useReorder } from '../../../hooks/useReorder.js';
import type { ShopAdminRoutes } from '../../../routes.js';
import type { BaseListedFacet, FacetCardProps } from '../facet.types.js';
import {
  type FacetFilter,
  filterCount,
  matchesFilter,
  withFilter,
} from '../utils/facetFilter.js';
import { DeleteFacet } from './DeleteFacet.js';
import { FacetFilters } from './FacetFilters.js';
import { FacetPanel } from './FacetPanel.js';

interface FacetListProps {
  facets: BaseListedFacet[];
  /** The one in the side panel, or `new`. */
  openedId: string | undefined;
  filter: FacetFilter;
  routes: ShopAdminRoutes;
  path: string;
  Card: ComponentType<FacetCardProps>;
}

/** All facets, in the order the shop has them. It's saved when a row is dropped. */
export function FacetList({
  facets,
  openedId,
  filter,
  routes,
  path,
  Card: FacetCard,
}: FacetListProps) {
  const { navigate } = useAdmin();
  const { run } = useAction(routes.reorderFacets);
  const { errors, fail, reset } = useForm();

  const { items, move } = useReorder(facets, async (ids) => {
    const [, error] = await run({ body: { ids } });

    if (error) {
      fail(error);
    } else {
      reset();
    }
  });

  const shown = items.filter((facet) => matchesFilter(facet, filter));
  const filtered = filterCount(filter) > 0;
  const sortable = !filtered && items.length > 1;
  const listPath = withFilter(path, filter);

  function handleDeleted(id: string): void {
    reset();

    if (id === openedId) {
      navigate(listPath, { force: true });
    }
  }

  // The filter may hide the new one
  const handleCreated = () => navigate(path, { force: true });

  return (
    <>
      <PageTitle>Facets</PageTitle>

      {items.length > 0 && (
        <FacetFilters
          filter={filter}
          shown={shown.length}
          total={items.length}
          covered={openedId !== undefined}
          onChange={(next) =>
            navigate(withFilter(path, next), { replace: true })
          }
        />
      )}

      <PageActions>
        <AddButton path={withFilter(`${path}/new`, filter)}>
          Add facet
        </AddButton>
      </PageActions>

      {errors.form && <ErrorMessage message={errors.form} />}

      {items.length === 0 && (
        <p className="p-4 text-muted-foreground">
          No facets yet. They describe products, so that the shop can be
          filtered by them, e.g. by material or brand.
        </p>
      )}

      {items.length > 0 && shown.length === 0 && (
        <p className="p-4 text-muted-foreground">No facet matches.</p>
      )}

      {shown.length > 0 && (
        <Card className="divide-y overflow-hidden p-0">
          <Sortable count={items.length} disabled={filtered} onMove={move}>
            {shown.map((facet, i) => (
              <SortableItem key={facet.id} index={i} label={facet.name}>
                <div
                  className={cn(
                    'flex items-center pr-1.5',
                    !sortable && 'pl-2.5',
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <FacetCard
                      facet={facet}
                      path={withFilter(`${path}/${facet.id}`, filter)}
                      opened={facet.id === openedId}
                    />
                  </div>
                  <DeleteFacet
                    facet={facet}
                    route={routes.deleteFacet}
                    compact
                    onDeleted={() => handleDeleted(facet.id)}
                    onError={fail}
                  />
                </div>
              </SortableItem>
            ))}
          </Sortable>
        </Card>
      )}

      <FacetPanel
        id={openedId}
        routes={routes}
        path={listPath}
        onCreated={handleCreated}
      />
    </>
  );
}
