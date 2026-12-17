import { implement } from '@tradk/api/server';

import { shopRoutes } from '../contract/shop';
import { catalogHandlers } from './shop/catalog';
import { checkoutHandlers } from './shop/checkout';

export const shopApi = implement(
  shopRoutes,
  { ...catalogHandlers, ...checkoutHandlers },
  {
    // The shop is for everyone
    authorize: () => true,
  },
);
