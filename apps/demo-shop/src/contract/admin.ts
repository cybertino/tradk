import { createAdminRoutes } from '@tradk/shop-api/admin';
import { z } from 'zod';

/** What the admin API has of the app's plugins, by the keys they have in `server/tradk.ts`. */
export const pluginFields = {
  loyalty: {
    Customers: {
      columns: z.object({ points: z.int() }),
      changes: z.object({ points: z.int().nonnegative() }),
    },
  },
};

/** What the admin calls. Has no server code. Add the app's own routes here. */
export const adminRoutes = { ...createAdminRoutes(pluginFields) };
