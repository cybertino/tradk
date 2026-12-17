import { dateTime, defineRoute } from '@tradk/api';
import { z } from 'zod';

import { ALREADY_EXISTS, ById, ListQuery } from '../../listing.routes.js';
import { fieldsOf } from '../../utils/routes.js';

const FacetValue = z.object({
  id: z.uuid(),
  facetId: z.uuid(),
  code: z.string(),
  name: z.string(),
});
const Facet = z.object({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  values: z.array(FacetValue),
});

/** Without its variants. */
const productFields = {
  id: z.uuid(),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
  active: z.boolean(),
  createdAt: dateTime(),
};

const variantFields = {
  id: z.uuid(),
  sku: z.string(),
  name: z.string().nullable(),
  /** In the currency's smallest unit, e.g. cents. */
  price: z.int(),
  compareAtPrice: z.int().nullable(),
  /** `null`: not tracked. */
  stock: z.int().nullable(),
  reserved: z.int(),
  active: z.boolean(),
  unavailable: z.boolean(),
  optionValues: z.array(FacetValue),
};

const NewVariant = z.object({
  sku: z.string().min(1),
  name: z.string().nullish(),
  price: z.int().nonnegative(),
  compareAtPrice: z.int().nonnegative().nullish(),
  stock: z.int().nonnegative().nullish(),
  active: z.boolean().optional(),
  unavailable: z.boolean().optional(),
  /** A value for each of the product's options. */
  optionValueIds: z.array(z.uuid()).optional(),
});

const ProductInput = z.object({
  name: z.string().min(1),
  slug: z.string().min(1),
  description: z.string().nullish(),
  active: z.boolean().optional(),
});

const NewProduct = ProductInput.extend({
  /** The facets that tell its variants apart. They can't be changed later. */
  optionFacetIds: z.array(z.uuid()).optional(),
  variants: z.tuple([NewVariant], NewVariant),
});

const variantErrors = {
  NOT_FOUND: 404,
  ALREADY_EXISTS,
  VARIANT_OPTIONS_INVALID: 409,
  VARIANT_OPTIONS_TAKEN: 409,
} as const;

export interface ProductFields {
  product?: z.ZodRawShape;
  variant?: z.ZodRawShape;
  /** What `updateProduct` takes besides the shop's own. */
  productChanges?: z.ZodRawShape;
  /** What `updateVariant` takes besides the shop's own. */
  variantChanges?: z.ZodRawShape;
}

export function productRoutes<F extends ProductFields>(fields: F) {
  const Variant = z.object({
    ...variantFields,
    ...fieldsOf(fields, 'variant'),
  });
  const ListedProduct = z.object({
    ...productFields,
    variants: z.array(Variant),
    ...fieldsOf(fields, 'product'),
  });

  const FullProduct = z.object({
    ...productFields,
    variants: z.array(Variant),
    /** What tells its variants apart, with all values there are. */
    options: z.array(z.object({ facet: Facet })),
    ...fieldsOf(fields, 'product'),
  });

  const ProductChanges = z.object({
    ...ProductInput.partial().shape,
    ...fieldsOf(fields, 'productChanges'),
  });
  const VariantChanges = z.object({
    ...NewVariant.partial().shape,
    ...fieldsOf(fields, 'variantChanges'),
  });

  return {
    /** The newest first. Finds them by name, slug or a variant's SKU. */
    listProducts: defineRoute({
      method: 'get',
      path: '/products',
      query: ListQuery,
      response: {
        200: z.object({
          products: z.array(ListedProduct),
          hasMore: z.boolean(),
        }),
      },
    }),

    getProduct: defineRoute({
      method: 'get',
      path: '/products/:id',
      params: ById,
      response: { 200: FullProduct },
      errors: { NOT_FOUND: 404 },
    }),

    createProduct: defineRoute({
      method: 'post',
      path: '/products',
      body: NewProduct,
      response: { 201: ById },
      errors: variantErrors,
    }),

    updateProduct: defineRoute({
      method: 'patch',
      path: '/products/:id',
      params: ById,
      body: ProductChanges,
      response: { 204: null },
      errors: { NOT_FOUND: 404, ALREADY_EXISTS },
    }),

    deleteProduct: defineRoute({
      method: 'delete',
      path: '/products/:id',
      params: ById,
      response: { 204: null },
      errors: { NOT_FOUND: 404, IN_USE: 409 },
    }),

    createVariant: defineRoute({
      method: 'post',
      path: '/products/:id/variants',
      params: ById,
      body: NewVariant,
      response: { 201: ById },
      errors: variantErrors,
    }),

    updateVariant: defineRoute({
      method: 'patch',
      path: '/variants/:id',
      params: ById,
      body: VariantChanges,
      response: { 204: null },
      errors: variantErrors,
    }),

    deleteVariant: defineRoute({
      method: 'delete',
      path: '/variants/:id',
      params: ById,
      response: { 204: null },
      errors: { NOT_FOUND: 404, IN_USE: 409, LAST_VARIANT: 409 },
    }),

    reorderVariants: defineRoute({
      method: 'put',
      path: '/products/:id/variants/order',
      params: ById,
      body: z.object({ ids: z.array(z.uuid()) }),
      response: { 204: null },
      errors: { LIST_CHANGED: 409 },
    }),

    listFacets: defineRoute({
      method: 'get',
      path: '/facets',
      response: { 200: z.object({ facets: z.array(Facet) }) },
    }),
  };
}
