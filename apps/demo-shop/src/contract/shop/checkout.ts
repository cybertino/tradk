import { dateTime, defineRoute } from '@tradk/api';
import { z } from 'zod';

const ById = z.object({ id: z.uuid() });

const CartItem = z.object({
  id: z.uuid(),
  productId: z.uuid(),
  variantId: z.uuid(),
  sku: z.string(),
  productName: z.string(),
  variantName: z.string().nullable(),
  quantity: z.int(),
  /** In the currency's smallest unit, e.g. cents. */
  price: z.int(),
  total: z.int(),
  /** Why it can't be ordered: it has to be changed or removed first. */
  problem: z.enum(['unavailable', 'not_enough_stock']).nullable(),
});

const Cart = z.object({
  id: z.uuid(),
  items: z.array(CartItem),
  total: z.int(),
  /** It's being paid, and can't be changed until this quote expires or is cancelled. */
  quoteId: z.uuid().nullable(),
  /** It's ordered: start a new one. */
  checkedOutAt: dateTime().nullable(),
});

const Checkout = z.object({
  /** What the customer saw, in the currency's smallest unit. */
  total: z.int().nonnegative(),
  name: z.string().min(1).nullish(),
  email: z.email().nullish(),
  phone: z.string().min(1).nullish(),
  country: z.string().min(1).nullish(),
  region: z.string().min(1).nullish(),
  city: z.string().min(1).nullish(),
  address: z.string().min(1).nullish(),
  postalCode: z.string().min(1).nullish(),
  note: z.string().nullish(),
});

const ofVariant = {
  status: 409,
  details: z.object({ variantId: z.uuid(), sku: z.string() }),
} as const;

/** Why a cart can't be changed. */
const cartErrors = {
  NOT_FOUND: 404,
  CART_BEING_PAID: 409,
  CART_ORDERED: 409,
} as const;

const itemErrors = {
  ...cartErrors,
  NOT_ENOUGH_STOCK: ofVariant,
  VARIANT_UNAVAILABLE: ofVariant,
  QUANTITY_TOO_HIGH: { status: 409, details: z.object({ max: z.int() }) },
} as const;

/** From a cart to an order. Whoever knows the id of a cart or quote can use it. */
export const checkoutRoutes = {
  createCart: defineRoute({
    method: 'post',
    path: '/carts',
    response: { 201: ById },
  }),

  getCart: defineRoute({
    method: 'get',
    path: '/carts/:id',
    params: ById,
    response: { 200: Cart },
    errors: { NOT_FOUND: 404 },
  }),

  addCartItem: defineRoute({
    method: 'post',
    path: '/carts/:id/items',
    params: ById,
    body: z.object({
      variantId: z.uuid(),
      quantity: z.int().positive().optional(),
    }),
    response: { 201: ById },
    errors: itemErrors,
  }),

  updateCartItem: defineRoute({
    method: 'patch',
    path: '/cart-items/:id',
    params: ById,
    body: z.object({ quantity: z.int().positive() }),
    response: { 204: null },
    errors: itemErrors,
  }),

  deleteCartItem: defineRoute({
    method: 'delete',
    path: '/cart-items/:id',
    params: ById,
    response: { 204: null },
    errors: cartErrors,
  }),

  /** Fixes the prices, and keeps the items for the customer until it expires. */
  createQuote: defineRoute({
    method: 'post',
    path: '/carts/:id/quote',
    params: ById,
    body: Checkout,
    response: { 201: z.object({ id: z.uuid(), expiresAt: dateTime() }) },
    errors: {
      ...cartErrors,
      CART_EMPTY: 409,
      NOT_ENOUGH_STOCK: ofVariant,
      VARIANT_UNAVAILABLE: ofVariant,
      TOTAL_CHANGED: { status: 409, details: z.object({ total: z.int() }) },
    },
  }),

  /** For going back to the cart. */
  cancelQuote: defineRoute({
    method: 'post',
    path: '/quotes/:id/cancel',
    params: ById,
    response: { 204: null },
    errors: { NOT_FOUND: 404, QUOTE_ORDERED: 409 },
  }),

  /** Without paying online, e.g. with cash on delivery. Doing it again gives the same order. */
  placeOrder: defineRoute({
    method: 'post',
    path: '/quotes/:id/order',
    params: ById,
    response: { 200: z.object({ id: z.uuid(), number: z.int() }) },
    errors: {
      NOT_FOUND: 404,
      CART_ORDERED: 409,
      QUOTE_CANCELLED: 409,
      QUOTE_EXPIRED: 409,
      NOT_ENOUGH_STOCK: ofVariant,
    },
  }),
};
