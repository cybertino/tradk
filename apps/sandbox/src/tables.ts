import { tradk } from './tradk.js';

/** The shop's tables with the plugins' columns. Import them from here, not from `@tradk/shop`. */
export const {
  Categories,
  Facets,
  FacetValues,
  ProductCategories,
  ProductFacetValues,
  ProductImages,
  ProductOptions,
  Products,
  ProductVariants,
  VariantFacetValues,
} = tradk.tables;
