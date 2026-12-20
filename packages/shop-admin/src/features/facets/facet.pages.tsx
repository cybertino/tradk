import { definePage, defineSlot, type Slot } from '@tradk/admin-react';

import type { AnyAdminRoutes } from '../../contract.types.js';
import type { ShopAdminRoutes } from '../../routes.js';
import { CATALOG } from '../../utils/navigation.js';
import { DefaultFacetCard } from './components/FacetCard.js';
import { FacetList } from './components/FacetList.js';
import type { FacetPages } from './facet.types.js';
import { filterOf } from './utils/facetFilter.js';

const PATH = '/facets';

/** The pages about facets, for the app's contract. */
export function facetPages<R extends AnyAdminRoutes>(
  appRoutes: R,
): FacetPages<R> {
  // Inside, only the shop's own fields matter
  const routes = appRoutes as unknown as ShopAdminRoutes;

  const FacetCard = defineSlot('FacetCard', DefaultFacetCard);

  const facetList = definePage({
    path: PATH,
    itemPath: `${PATH}/:id`,
    nav: { section: CATALOG, title: 'Facets' },
    source: routes.listFacets,
    transform: ({ data: { facets } }, { params, query }) => ({
      facets,
      openedId: params.id,
      filter: filterOf(query),
    }),
    component: ({ facets, openedId, filter }) => (
      <FacetList
        facets={facets}
        openedId={openedId}
        filter={filter}
        routes={routes}
        path={PATH}
        Card={FacetCard}
      />
    ),
  });

  return {
    pages: { facetList },
    slots: { FacetCard: FacetCard as Slot },
  };
}
