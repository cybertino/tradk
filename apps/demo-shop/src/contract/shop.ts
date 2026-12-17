import { catalogRoutes } from './shop/catalog';
import { checkoutRoutes } from './shop/checkout';

/**
 * What the shop's pages call. Anyone can call it, so it only has what
 * visitors may see. In a file of its own, so they don't download the admin's routes.
 */
export const shopRoutes = { ...catalogRoutes, ...checkoutRoutes };
