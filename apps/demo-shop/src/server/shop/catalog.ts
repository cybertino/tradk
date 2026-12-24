import { defineHandlers } from '@tradk/api/server';

import { shopRoutes } from '../../contract/shop';
import { facetValuesOf } from '../../shop/utils/facetKeys';
import { tradk } from '../tradk';
import { withImageUrls } from '../withImageUrls';

const { actions } = tradk;

export const catalogHandlers = defineHandlers(shopRoutes, {
  listProducts: async ({ query: { facet, ...query } }) => {
    const { products, hasMore } = await actions.listCatalogProducts({
      ...query,
      facetValues: facetValuesOf(facet),
    });

    return { products: products.map((item) => withImageUrls(item)), hasMore };
  },

  listFacets: async ({ query: { facet, search } }) => ({
    facets: await actions.listCatalogFacets({
      search,
      facetValues: facetValuesOf(facet),
    }),
  }),

  getProduct: async ({ params: { slug } }) => {
    const product = await actions.getCatalogProduct(slug);

    return {
      ...withImageUrls(product),
      options: product.options.map(({ option }) => ({
        optionId: option.id,
        name: option.name,
      })),
    };
  },
});
