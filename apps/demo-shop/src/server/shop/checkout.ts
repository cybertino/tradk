import { defineHandlers } from '@tradk/api/server';

import { shopRoutes } from '../../contract/shop';
import { tradk } from '../tradk';

const { actions } = tradk;

/** What the shop's prices are in. */
const CURRENCY = 'EUR';

export const checkoutHandlers = defineHandlers(shopRoutes, {
  createCart: () => actions.createCart({}),
  getCart: ({ params: { id } }) => actions.getCart(id),
  addCartItem: ({ params: { id }, body }) =>
    actions.addCartItem({ ...body, cartId: id }),

  updateCartItem: async ({ params: { id }, body: { quantity } }) => {
    await actions.updateCartItem({ id, quantity });
  },

  deleteCartItem: async ({ params: { id } }) => {
    await actions.deleteCartItem(id);
  },

  createQuote: ({ params: { id }, body }) =>
    actions.createQuoteFromCart({ ...body, cartId: id, currency: CURRENCY }),

  cancelQuote: async ({ params: { id } }) => {
    await actions.cancelQuote(id);
  },

  placeOrder: ({ params: { id } }) => actions.placeOrder(id),
});
