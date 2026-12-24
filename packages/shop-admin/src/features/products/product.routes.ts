import { dateTime, defineRoute } from '@tradk/api';
import { z } from 'zod';

import { ALREADY_EXISTS, ById, Flag, ListQuery } from '../../listing.routes.js';
import { fieldsOf } from '../../utils/routes.js';
import { facetValuesOf } from './utils/facetKeys.js';

const OptionValue = z.object({
  id: z.uuid(),
  optionId: z.uuid(),
  code: z.string(),
  name: z.string(),
});
const Option = z.object({
  id: z.uuid(),
  /** The only product that has it. `null`: shared. */
  productId: z.uuid().nullable(),
  code: z.string(),
  name: z.string(),
  values: z.array(OptionValue),
});

const Image = z.object({
  id: z.uuid(),
  url: z.string(),
  /** A smaller version, for lists. Without it, they show the image itself. */
  thumbnailUrl: z.string().optional(),
  /** What it shows, for those who can't see it. */
  alt: z.string().nullable(),
});

const NewImage = z.object({
  assetId: z.uuid(),
  alt: z.string().nullish(),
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
  optionValues: z.array(OptionValue),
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

const FacetValueChoice = z.union([
  z.object({ id: z.uuid() }),
  /** A new one, which is added to the facet. */
  z.object({
    facetId: z.uuid(),
    code: z.string().min(1),
    name: z.string().min(1),
  }),
]);

const ProductInput = z.object({
  name: z.string().min(1),
  slug: z.string().min(1),
  description: z.string().nullish(),
  active: z.boolean().optional(),
  /** All that it will have. */
  facetValues: z.array(FacetValueChoice).optional(),
});

const ProductOptionChoice = z.union([
  z.object({ optionId: z.uuid() }),
  z.object({
    code: z.string().min(1),
    name: z.string().min(1),
    values: z.array(
      z.object({ code: z.string().min(1), name: z.string().min(1) }),
    ),
  }),
]);

const VariantOfNewProduct = NewVariant.omit({ optionValueIds: true }).extend({
  /** A value for each of the product's options, by their codes: `{ size: 'm' }`. */
  options: z.record(z.string(), z.string()).optional(),
});

const NewProduct = ProductInput.extend({
  /** In the order to show: the first one stands for the product. */
  images: z.array(NewImage).optional(),
  /** What its variants differ by: shared options, and new ones that only it has. */
  options: z.array(ProductOptionChoice).optional(),
  variants: z.tuple([VariantOfNewProduct], VariantOfNewProduct),
});

/** One that only this product has, and has already. Its code stays, as do those of its values. */
const OwnOption = z.object({
  id: z.uuid(),
  name: z.string().min(1),
  /** All that it will have. Those without an id are new. */
  values: z.array(
    z.object({
      id: z.uuid().optional(),
      code: z.string().min(1),
      name: z.string().min(1),
    }),
  ),
});

const ProductOptionsChange = z.object({
  /** All that it will have, in the order to show. */
  options: z.array(z.union([OwnOption, ProductOptionChoice])),
  /** Those that stay, with a value for each option, by their codes. */
  variants: z.array(
    z.object({
      id: z.uuid(),
      options: z.record(z.string(), z.string()),
    }),
  ),
  newVariants: z.array(VariantOfNewProduct).optional(),
  deletedVariantIds: z.array(z.uuid()).optional(),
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
    /** The first one stands for the product. */
    images: z.array(Image),
    /** What describes it, for the catalog's filters. */
    facetValues: z.array(z.object({ id: z.uuid() })),
    variants: z.array(Variant),
    /** What its variants differ by, with all values there are. */
    options: z.array(z.object({ option: Option })),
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
      query: ListQuery.extend({
        /** Only those that are shown in the shop, or only those that aren't. */
        active: Flag.optional(),
        /** Only those without a variant that can be bought. */
        soldOut: Flag.optional(),
        /** Only those with any of a facet's values, for each facet: `material.cotton,material.wool,brand.acme`. */
        facetValues: z.string().transform(facetValuesOf).optional(),
      }),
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
      errors: { ...variantErrors, ASSET_NOT_IMAGE: 409 },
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

    /** Changes what its variants differ by, and which there are, at once. */
    setProductOptions: defineRoute({
      method: 'put',
      path: '/products/:id/options',
      params: ById,
      body: ProductOptionsChange,
      response: { 204: null },
      errors: { ...variantErrors, LIST_CHANGED: 409, LAST_VARIANT: 409 },
    }),

    createImage: defineRoute({
      method: 'post',
      path: '/products/:id/images',
      params: ById,
      body: NewImage,
      response: { 201: ById },
      errors: { NOT_FOUND: 404, ASSET_NOT_IMAGE: 409 },
    }),

    updateImage: defineRoute({
      method: 'patch',
      path: '/product-images/:id',
      params: ById,
      body: NewImage.pick({ alt: true }),
      response: { 204: null },
      errors: { NOT_FOUND: 404 },
    }),

    deleteImage: defineRoute({
      method: 'delete',
      path: '/product-images/:id',
      params: ById,
      response: { 204: null },
      errors: { NOT_FOUND: 404 },
    }),

    reorderImages: defineRoute({
      method: 'put',
      path: '/products/:id/images/order',
      params: ById,
      body: z.object({ ids: z.array(z.uuid()) }),
      response: { 204: null },
      errors: { LIST_CHANGED: 409 },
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

    /** Only the shared ones: a product's own come with it. */
    listProductOptions: defineRoute({
      method: 'get',
      path: '/product-options',
      response: { 200: z.object({ options: z.array(Option) }) },
    }),
  };
}
