import { z } from 'zod';
import { route } from '@tradk/api';

route.post('/products', {
  body: z.object({}),
  response: z.object({}),
});
