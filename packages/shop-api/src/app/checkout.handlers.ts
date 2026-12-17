import type { Handlers } from '@tradk/api/server';

import { shopOf, type ShopTradk } from '../shared/shopTradk.js';
import type { CheckoutRoutes } from './checkout.routes.js';

export function checkoutHandlers(tradk: ShopTradk, currency: string): Handlers<CheckoutRoutes> {
  const { actions } = shopOf(tradk);

  return {
    createCart: () => actions.createCart({}),
    getCart: ({ params: { id } }) => actions.getCart(id),
    addCartItem: ({ params: { id }, body }) => actions.addCartItem({ ...body, cartId: id }),

    updateCartItem: async ({ params: { id }, body: { quantity } }) => {
      await actions.updateCartItem({ id, quantity });
    },

    deleteCartItem: async ({ params: { id } }) => {
      await actions.deleteCartItem(id);
    },

    createQuote: ({ params: { id }, body }) => actions.createQuoteFromCart({ ...body, cartId: id, currency }),

    cancelQuote: async ({ params: { id } }) => {
      await actions.cancelQuote(id);
    },

    placeOrder: ({ params: { id } }) => actions.placeOrder(id),
  };
}
