import type { Handlers } from '@tradk/api/server';

import type { AdminRoutes, PluginsFields } from '../admin.js';
import type { ShopTradk } from '../shared/shopTradk.js';
import { customerHandlers } from './customers.handlers.js';
import { orderHandlers } from './orders.handlers.js';
import { productHandlers } from './products.handlers.js';

export type { ShopTradk } from '../shared/shopTradk.js';

export interface AdminHandlersOptions<P extends PluginsFields> {
  /** The same as `createAdminRoutes()` gets. */
  pluginFields?: P;
}

/**
 * Implements the admin API with the shop's actions. Replace any of them:
 *
 *   implement(routes, { ...createAdminHandlers(tradk, { pluginFields }), listCustomers: ... }, { authorize });
 */
export function createAdminHandlers<const P extends PluginsFields = {}>(
  tradk: ShopTradk<P>,
  { pluginFields = {} as P }: AdminHandlersOptions<P> = {},
): Handlers<AdminRoutes<P>> {
  const handlers: Handlers<AdminRoutes> = {
    ...customerHandlers(tradk, pluginFields),
    ...productHandlers(tradk, pluginFields),
    ...orderHandlers(tradk),
  };

  // Which plugins there are isn't known here: `implement()` checks what's sent against the contract
  return handlers as unknown as Handlers<AdminRoutes<P>>;
}
