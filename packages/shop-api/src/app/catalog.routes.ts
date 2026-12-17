import { defineRoute } from '@tradk/api';
import { z } from 'zod';

import { ListQuery } from '../shared/listing.js';
import { columnsShape, type PluginsFields } from '../shared/pluginFields.js';

const OptionValue = z.object({ id: z.uuid(), facetId: z.uuid(), name: z.string() });

const productShape = {
  id: z.uuid(),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
};

const variantShape = {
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
};

/** Only products and variants that are shown in the shop. */
export function catalogRoutes<P extends PluginsFields>(pluginFields: P) {
  const Variant = z.object({ ...variantShape, ...columnsShape(pluginFields, 'ProductVariants') });
  const Product = z.object({ ...productShape, variants: z.array(Variant), ...columnsShape(pluginFields, 'Products') });

  const ProductWithOptions = z.object({
    ...productShape,
    variants: z.array(Variant),
    /** What tells its variants apart, e.g. "Color", in the order to show them. */
    options: z.array(z.object({ facetId: z.uuid(), name: z.string() })),
    ...columnsShape(pluginFields, 'Products'),
  });

  return {
    listProducts: defineRoute({
      method: 'get',
      path: '/products',
      query: ListQuery,
      response: { 200: z.object({ products: z.array(Product), hasMore: z.boolean() }) },
    }),

    getProduct: defineRoute({
      method: 'get',
      path: '/products/:slug',
      params: z.object({ slug: z.string() }),
      response: { 200: ProductWithOptions },
      errors: { NOT_FOUND: 404 },
    }),
  };
}

export type CatalogRoutes = ReturnType<typeof catalogRoutes<{}>>;
