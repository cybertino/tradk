import { tradk } from './tradk.js';

/** The shop's tables with the plugins' columns. Import them from here, not from `@tradk/shop`. */
export const {
  CartItems,
  Carts,
  Categories,
  Customers,
  Facets,
  FacetValues,
  LineItems,
  Orders,
  ProductCategories,
  ProductFacetValues,
  ProductImages,
  ProductOptions,
  Products,
  ProductVariants,
  Quotes,
  VariantFacetValues,
} = tradk.tables;
