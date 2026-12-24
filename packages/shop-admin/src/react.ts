import type { AnyAdminRoutes } from './contract.types.js';
import { customerPages } from './features/customers/customer.pages.js';
import type { CustomerPages } from './features/customers/customer.types.js';
import { facetPages } from './features/facets/facet.pages.js';
import type { FacetPages } from './features/facets/facet.types.js';
import { orderPages } from './features/orders/order.pages.js';
import type { OrderPages } from './features/orders/order.types.js';
import { productPages } from './features/products/product.pages.js';
import type { ProductPages } from './features/products/product.types.js';
import { quotePages } from './features/quotes/quote.pages.js';
import type { QuotePages } from './features/quotes/quote.types.js';

export type {
  CustomerChangesOf,
  CustomerFormSectionProps,
  CustomerOf,
} from './features/customers/customer.types.js';
export type { FacetOf, ListedFacetOf } from './features/facets/facet.types.js';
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
export type { ListedQuoteOf, QuoteOf } from './features/quotes/quote.types.js';
export type { AnyAdminRoutes } from './contract.types.js';

export interface ShopAdmin<R extends AnyAdminRoutes> {
  pages: ProductPages<R>['pages'] &
    FacetPages<R>['pages'] &
    OrderPages<R>['pages'] &
    QuotePages<R>['pages'] &
    CustomerPages<R>['pages'];
  slots: ProductPages<R>['slots'] &
    FacetPages<R>['slots'] &
    OrderPages<R>['slots'] &
    QuotePages<R>['slots'] &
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
  const facets = facetPages(routes);
  const orders = orderPages(routes);
  const quotes = quotePages(routes);
  const customers = customerPages(routes);

  return {
    pages: {
      ...products.pages,
      ...facets.pages,
      ...orders.pages,
      ...quotes.pages,
      ...customers.pages,
    },
    slots: {
      ...products.slots,
      ...facets.slots,
      ...orders.slots,
      ...quotes.slots,
      ...customers.slots,
    },
  };
}
