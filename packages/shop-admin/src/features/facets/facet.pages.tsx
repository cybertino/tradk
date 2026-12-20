import { definePage, defineSlot, type Slot } from '@tradk/admin-react';

import type { AnyAdminRoutes } from '../../contract.types.js';
import type { ShopAdminRoutes } from '../../routes.js';
import { CATALOG } from '../../utils/navigation.js';
import { DefaultFacetCard } from './components/FacetCard.js';
import { FacetCreate } from './components/FacetCreate.js';
import { FacetDetail } from './components/FacetDetail.js';
import { FacetList } from './components/FacetList.js';
import type { FacetPages } from './facet.types.js';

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
    nav: { section: CATALOG, title: 'Facets' },
    source: routes.listFacets,
    transform: ({ data }) => data,
    component: ({ facets }) => (
      <FacetList
        facets={facets}
        route={routes.reorderFacets}
        path={PATH}
        Card={FacetCard}
      />
    ),
  });

  const facetCreate = definePage({
    path: `${PATH}/new`,
    component: () => <FacetCreate route={routes.createFacet} path={PATH} />,
  });

  const facetDetail = definePage({
    path: `${PATH}/:id`,
    source: routes.getFacet,
    input: ({ params }) => ({ params: { id: params.id! } }),
    transform: ({ data }) => ({ facet: data }),
    component: ({ facet }) => (
      <FacetDetail facet={facet} routes={routes} path={PATH} />
    ),
  });

  return {
    pages: { facetList, facetCreate, facetDetail },
    slots: { FacetCard: FacetCard as Slot },
  };
}
