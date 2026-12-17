import { tradk } from './tradk.js';

/** The shop's actions, which also take the plugins' data. */
export const {
  addCartItem,
  cancelOrder,
  cancelQuote,
  completeOrder,
  createCart,
  createFacet,
  createProduct,
  createProductVariant,
  createQuoteFromCart,
  deleteCartItem,
  getCart,
  placeOrder,
  updateCartItem,
} = tradk.actions;
