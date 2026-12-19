import { defineRoute } from '@tradk/api';
import { z } from 'zod';

const ListQuery = z.object({
  search: z.string().optional(),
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
    z.object({ id: z.uuid(), url: z.string(), alt: z.string().nullable() }),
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

/** Only products and variants that are shown in the shop. */
export const catalogRoutes = {
  /** In the order of their names. Finds them by name. */
  listProducts: defineRoute({
    method: 'get',
    path: '/products',
    query: ListQuery,
    response: {
      200: z.object({ products: z.array(Product), hasMore: z.boolean() }),
    },
  }),

  getProduct: defineRoute({
    method: 'get',
    path: '/products/:slug',
    params: z.object({ slug: z.string() }),
    response: { 200: ProductWithOptions },
    errors: { NOT_FOUND: 404 },
  }),
};
