import type { FastifyPluginAsync } from 'fastify';

import { cancelQuote, placeOrder } from '../actions.js';
import { idParam } from '../shared/idParam.js';

export const quoteRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post('/quotes/:id/cancel', async (request) => cancelQuote(idParam(request)));

  // Without paying online, e.g. with cash on delivery. Ordering it again returns the same order.
  fastify.post('/quotes/:id/order', async (request) => placeOrder(idParam(request)));
};
