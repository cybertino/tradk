import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

import {
  addCartItem,
  createCart,
  createQuoteFromCart,
  deleteCartItem,
  getCart,
  updateCartItem,
} from '../actions.js';
import { idParam } from '../shared/idParam.js';

/** What this app's prices are in. */
const CURRENCY = 'EUR';

const NewItem = z.object({
  variantId: z.uuid(),
  quantity: z.int().positive().optional(),
});

const ItemChanges = z.object({
  quantity: z.int().positive(),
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

/** A guest's cart: whoever knows its id can use it. */
export const cartRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post('/carts', async (_request, reply) => reply.status(201).send(await createCart({})));

  fastify.get('/carts/:id', async (request) => getCart(idParam(request)));

  fastify.post('/carts/:id/items', async (request, reply) => {
    const item = await addCartItem({ ...NewItem.parse(request.body), cartId: idParam(request) });

    return reply.status(201).send(item);
  });

  fastify.patch('/cart-items/:id', async (request) =>
    updateCartItem({ ...ItemChanges.parse(request.body), id: idParam(request) }),
  );

  fastify.delete('/cart-items/:id', async (request) => deleteCartItem(idParam(request)));

  fastify.post('/carts/:id/quote', async (request, reply) => {
    const quote = await createQuoteFromCart({
      ...Checkout.parse(request.body),
      cartId: idParam(request),
      currency: CURRENCY,
    });

    return reply.status(201).send(quote);
  });
};
