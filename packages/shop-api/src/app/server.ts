import type { Handlers } from '@tradk/api/server';

import type { AppRoutes, PluginsFields } from '../app.js';
import type { ShopTradk } from '../shared/shopTradk.js';
import { catalogHandlers } from './catalog.handlers.js';
import { checkoutHandlers } from './checkout.handlers.js';

export type { ShopTradk } from '../shared/shopTradk.js';

export interface AppHandlersOptions<P extends PluginsFields> {
  /** What the shop's prices are in: an ISO 4217 code, e.g. `EUR`. */
  currency: string;
  /** The same as `createAppRoutes()` gets. */
  pluginFields?: P;
}

/**
 * Implements the app API with the shop's actions, for guests. Replace any of them:
 *
 *   implement(routes, { ...createAppHandlers(tradk, { currency: 'EUR' }), listProducts: ... }, { authorize });
 */
export function createAppHandlers<const P extends PluginsFields = {}>(
  tradk: ShopTradk<P>,
  { currency }: AppHandlersOptions<P>,
): Handlers<AppRoutes<P>> {
  const handlers: Handlers<AppRoutes> = { ...catalogHandlers(tradk), ...checkoutHandlers(tradk, currency) };

  // Which plugins there are isn't known here: `implement()` checks what's sent against the contract
  return handlers as unknown as Handlers<AppRoutes<P>>;
}
