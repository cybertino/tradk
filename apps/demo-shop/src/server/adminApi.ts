import { implement } from '@tradk/api/server';
import { createAdminHandlers } from '@tradk/shop-api/admin/server';

import { adminRoutes, pluginFields } from '../contract/admin';
import { tradk } from './tradk';

export const adminApi = implement(adminRoutes, createAdminHandlers(tradk, { pluginFields }), {
  // There's no sign-in in this example, so it only works in development
  authorize: () => process.env.NODE_ENV === 'development',
});
