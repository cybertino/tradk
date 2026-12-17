import { implement } from '@tradk/api/server';
import { createAppHandlers } from '@tradk/shop-api/app/server';

import { appRoutes } from '../contract/app';
import { tradk } from './tradk';

export const appApi = implement(appRoutes, createAppHandlers(tradk, { currency: 'EUR' }), {
  // The shop is for everyone
  authorize: () => true,
});
