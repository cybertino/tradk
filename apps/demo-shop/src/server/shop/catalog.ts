import { defineHandlers } from '@tradk/api/server';

import { shopRoutes } from '../../contract/shop';
import { tradk } from '../tradk';

const { actions } = tradk;

export const catalogHandlers = defineHandlers(shopRoutes, {
  listProducts: ({ query }) => actions.listCatalogProducts(query),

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
