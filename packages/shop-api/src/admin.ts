import { customerRoutes } from './admin/customers.routes.js';
import { orderRoutes } from './admin/orders.routes.js';
import { productRoutes } from './admin/products.routes.js';
import type { PluginsFields } from './shared/pluginFields.js';

export type { ListQuery } from './shared/listing.js';
export type { PluginFields, PluginsFields, TableFields } from './shared/pluginFields.js';

/**
 * The admin API, for the shop's staff: what the server implements and the
 * admin's UI calls. The app describes the fields it wants from its plugins, under the keys
 * they have in `createTradk()`, and can add routes of its own:
 *
 *   export const routes = {
 *     ...createAdminRoutes({ loyalty: { Customers: { columns, changes } } }),
 *     listReturns: defineRoute({ ... }),
 *   };
 */
export function createAdminRoutes<const P extends PluginsFields = {}>(pluginFields: P = {} as P) {
  return { ...customerRoutes(pluginFields), ...productRoutes(pluginFields), ...orderRoutes(pluginFields) };
}

export type AdminRoutes<P extends PluginsFields = {}> = ReturnType<typeof createAdminRoutes<P>>;
