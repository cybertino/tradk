import { z } from 'zod';
import { defineRoute } from '@tradk/api';

export const createProduct = defineRoute({
  method: 'post',
  path: '/products',
  body: z.object({}),
  response: z.object({}),
});
