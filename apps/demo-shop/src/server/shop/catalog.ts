import { defineHandlers } from '@tradk/api/server';

import { shopRoutes } from '../../contract/shop';
import { facetValuesOf } from '../../shop/utils/facetKeys';
import { tradk } from '../tradk';

const { actions } = tradk;

export const catalogHandlers = defineHandlers(shopRoutes, {
  listProducts: ({ query: { facet, ...query } }) =>
    actions.listCatalogProducts({
      ...query,
      facetValues: facetValuesOf(facet),
    }),

  listFacets: async ({ query: { facet, search } }) => ({
    facets: await actions.listCatalogFacets({
      search,
      facetValues: facetValuesOf(facet),
    }),
  }),

  getProduct: async ({ params: { slug } }) => {
    const product = await actions.getCatalogProduct(slug);

    return {
      ...product,
      options: product.options.map(({ option }) => ({
        optionId: option.id,
        name: option.name,
      })),
    };
  },
});
