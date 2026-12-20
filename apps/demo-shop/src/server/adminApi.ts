import { createApi } from '@tradk/api/server';

import { adminRoutes } from '../contract/admin';
import { customerHandlers } from './admin/customers';
import { facetHandlers } from './admin/facets';
import { orderHandlers } from './admin/orders';
import { productHandlers } from './admin/products';

export const adminApi = createApi(
  adminRoutes,
  {
    ...customerHandlers,
    ...productHandlers,
    ...facetHandlers,
    ...orderHandlers,
  },
  {
    // There's no sign-in in this example, so it only works in development
    authorize: () => process.env.NODE_ENV === 'development',
  },
);
