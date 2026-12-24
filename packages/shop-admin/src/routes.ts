import {
  customerRoutes,
  type CustomerFields,
} from './features/customers/customer.routes.js';
import { facetRoutes } from './features/facets/facet.routes.js';
import {
  orderRoutes,
  type OrderFields,
} from './features/orders/order.routes.js';
import {
  productRoutes,
  type ProductFields,
} from './features/products/product.routes.js';
import { quoteRoutes } from './features/quotes/quote.routes.js';

/** Fields the app adds to the shop's, e.g. of its plugins, by what has them. */
export type ShopAdminFields = CustomerFields & ProductFields & OrderFields;

/**
 * The routes the shop's admin calls: a start for the app's contract, which
 * the app's server implements. Give the fields the app adds, e.g. its
 * plugins', and replace or add routes as the app needs:
 *
 *   export const adminRoutes = {
 *     ...shopAdminRoutes({
 *       customer: { loyalty: z.object({ points: z.int() }) },
 *       customerChanges: { loyalty: z.object({ points: z.int().nonnegative() }).optional() },
 *     }),
 *     listReturns: defineRoute({ ... }),
 *   };
 */
export function shopAdminRoutes<const F extends ShopAdminFields = {}>(
  fields: F = {} as F,
) {
  return {
    ...customerRoutes(fields),
    ...productRoutes(fields),
    ...facetRoutes(),
    ...orderRoutes(fields),
    ...quoteRoutes(),
  };
}

/** With the shop's own fields: what the admin's components need, at least. */
export type ShopAdminRoutes = ReturnType<typeof shopAdminRoutes<{}>>;
