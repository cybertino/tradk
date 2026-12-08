import { z } from 'zod';
import { defineRoute } from '@tradk/api';

import { routeContext } from '../../routeContext.js';
import { createProduct } from './functions/createProduct.js';

export const createProductRoute = defineRoute({
  method: 'post',
  path: '/products',
  body: z.object({
    name: z.string(),
    description: z.string().nullish(),
  }),
  response: {
    201: z.object({ id: z.string() }),
  },
});

export const routes = [
  routeContext.handleRoute(createProductRoute, async ({ body }) =>
    createProduct(body),
  ),
];
