import { defineRoute } from '@tradk/api';
import { z } from 'zod';

const CatalogFilter = z.object({
  search: z.string().optional(),
  /** Facets' values: `?facet=material.cotton&facet=brand.acme`. One alone comes as text. */
  facet: z
    .union([z.array(z.string()), z.string().transform((key) => [key])])
    .default([]),
});

const ListQuery = CatalogFilter.extend({
  page: z.coerce.number<number>().int().positive().default(1),
});

const OptionValue = z.object({
  id: z.uuid(),
  optionId: z.uuid(),
  name: z.string(),
});

const productFields = {
  id: z.uuid(),
  name: z.string(),
  slug: z.string(),
  /** Markdown. */
  description: z.string().nullable(),
  /** The first one stands for the product. */
  images: z.array(
    z.object({
      id: z.uuid(),
      url: z.string(),
      /** Small and square, for lists. */
      thumbnailUrl: z.string(),
      alt: z.string().nullable(),
    }),
  ),
};

const Variant = z.object({
  id: z.uuid(),
  sku: z.string(),
  name: z.string().nullable(),
  /** In the currency's smallest unit, e.g. cents. */
  price: z.int(),
  /** The price before a discount. */
  compareAtPrice: z.int().nullable(),
  /** Whether it can be bought now. How many there are is the shop's own business. */
  available: z.boolean(),
  optionValues: z.array(OptionValue),
});

const Product = z.object({ ...productFields, variants: z.array(Variant) });

const ProductWithOptions = Product.extend({
  /** What its variants differ by, e.g. "Color", in the order to show them. */
  options: z.array(z.object({ optionId: z.uuid(), name: z.string() })),
});

const Facet = z.object({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  values: z.array(
    z.object({
      id: z.uuid(),
      code: z.string(),
      name: z.string(),
      /** How many products it would show. */
      productCount: z.int(),
    }),
  ),
});

/** Only products and variants that are shown in the shop. */
export const catalogRoutes = {
  /** In the order of their names. Finds them by name, and by facets: any of a facet's values, for each facet. */
  listProducts: defineRoute({
    method: 'get',
    path: '/products',
    query: ListQuery,
    response: {
      200: z.object({ products: z.array(Product), hasMore: z.boolean() }),
    },
  }),

  /** Those that the products have. With a filter, the counts are of what else would be shown. */
  listFacets: defineRoute({
    method: 'get',
    path: '/facets',
    query: CatalogFilter,
    response: { 200: z.object({ facets: z.array(Facet) }) },
  }),

  getProduct: defineRoute({
    method: 'get',
    path: '/products/:slug',
    params: z.object({ slug: z.string() }),
    response: { 200: ProductWithOptions },
    errors: { NOT_FOUND: 404 },
  }),
};
