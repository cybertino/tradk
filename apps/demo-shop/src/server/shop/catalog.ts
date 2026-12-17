import type { Handlers } from '@tradk/api/server';

import type { shopRoutes } from '../../contract/shop';
import { tradk } from '../tradk';

const { actions } = tradk;

export const catalogHandlers = {
  listProducts: ({ query }) => actions.listCatalogProducts(query),

  getProduct: async ({ params: { slug } }) => {
    const product = await actions.getCatalogProduct(slug);

    return {
      ...product,
      options: product.options.map(({ facet }) => ({
        facetId: facet.id,
        name: facet.name,
      })),
    };
  },
} satisfies Partial<Handlers<typeof shopRoutes>>;
