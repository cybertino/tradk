import { defineCore } from '@tradk/framework';

import * as categories from './features/categories/index.js';
import * as facets from './features/facets/index.js';
import * as products from './features/products/index.js';

import migrations from './migrations/index.js';

// By name, so the types of plugins and apps can refer to them
export * from './features/categories/tables/index.js';
export * from './features/facets/tables/index.js';
export * from './features/products/tables/index.js';
export type {
  CategoryChanges,
  CategoryOrder,
  CategoryProduct,
  CategoryProductOrder,
  NewCategory,
} from './features/categories/actions/index.js';
export type { FacetChanges, FacetValueChanges, NewFacet, NewFacetValue } from './features/facets/actions/index.js';
export type {
  NewProduct,
  NewProductImage,
  NewProductVariant,
  ProductChanges,
  ProductImageChanges,
  ProductVariantChanges,
} from './features/products/actions/index.js';

const shop = defineCore({
  name: 'shop',
  tables: {
    ...categories.tables,
    ...facets.tables,
    ...products.tables,
  },
  actions: {
    ...categories.actions,
    ...facets.actions,
    ...products.actions,
  },
  migrations,
});

/** For plugins: `definePlugin((core: Shop) => ...)`. */
export type Shop = typeof shop;

export default shop;
