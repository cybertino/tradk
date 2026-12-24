import { defineCore } from '@tradk/framework';

import * as assets from './features/assets/index.js';
import * as carts from './features/carts/index.js';
import * as categories from './features/categories/index.js';
import * as customers from './features/customers/index.js';
import * as facets from './features/facets/index.js';
import * as productOptions from './features/productOptions/index.js';
import * as orders from './features/orders/index.js';
import * as products from './features/products/index.js';
import * as quotes from './features/quotes/index.js';

import migrations from './migrations/index.js';

// By name, so the types of plugins and apps can refer to them
export * from './features/assets/tables/index.js';
export * from './features/assets/events.js';
export * from './features/carts/tables/index.js';
export * from './features/categories/tables/index.js';
export * from './features/customers/tables/index.js';
export * from './features/facets/tables/index.js';
export * from './features/productOptions/tables/index.js';
export * from './features/orders/tables/index.js';
export * from './features/orders/events.js';
export * from './features/products/tables/index.js';
export * from './features/quotes/tables/index.js';
export type {
  NewAsset,
  NewLinkedAsset,
  NewStoredAsset,
} from './features/assets/actions/index.js';
export type {
  CartItemChanges,
  NewCart,
  NewCartItem,
} from './features/carts/actions/index.js';
export type { CartItemProblem } from './features/carts/utils/cartProblems.js';
export type {
  CategoryChanges,
  CategoryOrder,
  CategoryProduct,
  CategoryProductOrder,
  NewCategory,
} from './features/categories/actions/index.js';
export type {
  CustomerChanges,
  NewCustomer,
} from './features/customers/actions/index.js';
export type {
  FacetChanges,
  FacetValueChanges,
  NewFacet,
  NewFacetValue,
} from './features/facets/actions/index.js';
export type { FacetValueInput } from './features/facets/internal/saveFacetValues.js';
export type {
  NewProductOption,
  NewProductOptionValue,
  ProductOptionChanges,
  ProductOptionValueChanges,
} from './features/productOptions/actions/index.js';
export type {
  ProductOptionInput,
  ProductOptionValueInput,
} from './features/productOptions/internal/insertProductOption.js';
export type { OwnOptionInput } from './features/productOptions/internal/saveOwnOption.js';
export type { ProductOptionChoice } from './features/products/internal/addProductOptions.js';
export type { CatalogFilter } from './features/products/internal/catalogProductIds.js';
export type {
  CatalogQuery,
  FacetValueChoice,
  NewProduct,
  NewProductImage,
  NewProductVariant,
  ProductChanges,
  ProductImageChanges,
  ProductListQuery,
  ProductOptionsChange,
  ProductVariantChanges,
} from './features/products/actions/index.js';
export type { ListOrdersQuery } from './features/orders/actions/index.js';
export type {
  ListQuotesQuery,
  NewCartQuote,
  QuoteCharge,
} from './features/quotes/actions/index.js';
export type { QuoteStatus } from './features/quotes/internal/quoteStatus.js';
export type { ListQuery } from './shared/utils/paging.js';
export type { ShopErrorCode } from './shared/utils/shopError.js';

const shop = defineCore({
  name: 'shop',
  tables: {
    ...assets.tables,
    ...carts.tables,
    ...categories.tables,
    ...customers.tables,
    ...facets.tables,
    ...productOptions.tables,
    ...orders.tables,
    ...products.tables,
    ...quotes.tables,
  },
  actions: {
    ...assets.actions,
    ...carts.actions,
    ...categories.actions,
    ...customers.actions,
    ...facets.actions,
    ...productOptions.actions,
    ...orders.actions,
    ...products.actions,
    ...quotes.actions,
  },
  events: {
    ...assets.events,
    ...orders.events,
  },
  jobs: {
    ...assets.jobs,
  },
  migrations,
});

/** For plugins: `definePlugin((core: Shop) => ...)`. */
export type Shop = typeof shop;

export default shop;
