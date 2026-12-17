import { customerPages } from './customers/customerPages.js';
import type { CustomerPages } from './customers/customers.types.js';
import { orderPages } from './orders/orderPages.js';
import type { OrderPages } from './orders/orders.types.js';
import { productPages } from './products/productPages.js';
import type { ProductPages } from './products/products.types.js';
import type { AnyAdminRoutes } from './shared/contract.js';

export type {
  CustomerChangesOf,
  CustomerFormSectionProps,
  CustomerOf,
} from './customers/customers.types.js';
export type { ListedOrderOf, OrderOf } from './orders/orders.types.js';
export type {
  ListedProductOf,
  ProductChangesOf,
  ProductFormSectionProps,
  ProductOf,
  VariantChangesOf,
  VariantFormSectionProps,
  VariantOf,
} from './products/products.types.js';
export type { AnyAdminRoutes } from './shared/contract.js';

export interface ShopAdmin<R extends AnyAdminRoutes> {
  pages: ProductPages<R>['pages'] &
    OrderPages<R>['pages'] &
    CustomerPages<R>['pages'];
  slots: ProductPages<R>['slots'] &
    OrderPages<R>['slots'] &
    CustomerPages<R>['slots'];
}

/**
 * The shop's pages, and the components in them that an app can replace:
 *
 *   const shop = createShopAdmin(routes);
 *   const registry = defineRegistry({ ...baseSlots, ...shop.slots }, { CustomerCard: ... });
 *
 *   <Admin pages={shop.pages} registry={registry} ... />
 */
export function createShopAdmin<R extends AnyAdminRoutes>(
  routes: R,
): ShopAdmin<R> {
  const products = productPages(routes);
  const orders = orderPages(routes);
  const customers = customerPages(routes);

  return {
    pages: { ...products.pages, ...orders.pages, ...customers.pages },
    slots: { ...products.slots, ...orders.slots, ...customers.slots },
  };
}
