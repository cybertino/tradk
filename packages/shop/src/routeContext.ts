import { defineRouteContext } from '@tradk/module';
import { z } from 'zod';

/** What the shop's routes need from the request. Its handlers are typed from it. */
export const routeContext = defineRouteContext({
  user: z.object({
    id: z.string(),
  }),
});
