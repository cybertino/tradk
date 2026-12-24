import { createApi } from '@tradk/api/server';

import { adminRoutes } from '../contract/admin';
import { customerHandlers } from './admin/customers';
import { emailHandlers } from './admin/emails';
import { smsHandlers } from './admin/sms';
import { facetHandlers } from './admin/facets';
import { orderHandlers } from './admin/orders';
import { quoteHandlers } from './admin/quotes';
import { productHandlers } from './admin/products';

export const adminApi = createApi(
  adminRoutes,
  {
    ...customerHandlers,
    ...productHandlers,
    ...facetHandlers,
    ...orderHandlers,
    ...quoteHandlers,
    ...emailHandlers,
    ...smsHandlers,
  },
  {
    // There's no sign-in in this example, so it only works in development
    authorize: () => process.env.NODE_ENV === 'development',
  },
);
