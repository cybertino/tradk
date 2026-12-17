import { catalogRoutes } from './app/catalog.routes.js';
import { checkoutRoutes } from './app/checkout.routes.js';
import type { PluginsFields } from './shared/pluginFields.js';

export type { ListQuery } from './shared/listing.js';
export type { PluginFields, PluginsFields, TableFields } from './shared/pluginFields.js';

/**
 * The app API, for the shop's visitors: what the server implements and the
 * shop's website or mobile app calls. Anyone can call it, so it only has what
 * they may see. The app can give it columns of its plugins, replace routes with
 * ones shaped for its own pages, and add others:
 *
 *   export const routes = {
 *     ...createAppRoutes({ reviews: { Products: { columns } } }),
 *     listBrands: defineRoute({ ... }),
 *   };
 */
export function createAppRoutes<const P extends PluginsFields = {}>(pluginFields: P = {} as P) {
  return { ...catalogRoutes(pluginFields), ...checkoutRoutes };
}

export type AppRoutes<P extends PluginsFields = {}> = ReturnType<typeof createAppRoutes<P>>;
