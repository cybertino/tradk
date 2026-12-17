import type { AnyAdminRoutes } from './contract.types.js';
import { customerPages } from './features/customers/customer.pages.js';
import type { CustomerPages } from './features/customers/customer.types.js';
import { orderPages } from './features/orders/order.pages.js';
import type { OrderPages } from './features/orders/order.types.js';
import { productPages } from './features/products/product.pages.js';
import type { ProductPages } from './features/products/product.types.js';

export type {
  CustomerChangesOf,
  CustomerFormSectionProps,
  CustomerOf,
} from './features/customers/customer.types.js';
export type { ListedOrderOf, OrderOf } from './features/orders/order.types.js';
export type {
  ListedProductOf,
  ProductChangesOf,
  ProductFormSectionProps,
  ProductOf,
  VariantChangesOf,
  VariantFormSectionProps,
  VariantOf,
} from './features/products/product.types.js';
export type { AnyAdminRoutes } from './contract.types.js';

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
 *   const components = defineComponents({ ...baseSlots, ...shop.slots }, { CustomerCard: ... });
 *
 *   <Admin pages={shop.pages} components={components} ... />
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
