import type { Page, SectionSlot, Slot } from '@tradk/admin-react';
import type { ResponseOf } from '@tradk/api';

import type {
  AnyAdminRoutes,
  BodyOf,
  FormSectionProps,
  PluginFormSections,
} from '../../contract.types.js';
import type { ShopAdminRoutes } from '../../routes.js';

/** A product as the list has it, with the columns of the app's plugins. */
export type ListedProductOf<R extends AnyAdminRoutes> =
  ResponseOf<R['listProducts']> extends { products: (infer P)[] } ? P : never;

/** A product with its options too. */
export type ProductOf<R extends AnyAdminRoutes> = ResponseOf<R['getProduct']>;

export type ProductChangesOf<R extends AnyAdminRoutes> = BodyOf<
  R['updateProduct']
>;

export type VariantOf<R extends AnyAdminRoutes> =
  ProductOf<R> extends { variants: (infer V)[] } ? V : never;

export type VariantChangesOf<R extends AnyAdminRoutes> = BodyOf<
  R['updateVariant']
>;

/** What the shop's own components need. */
export type BaseProduct = ProductOf<ShopAdminRoutes>;

export type BaseProductChanges = ProductChangesOf<ShopAdminRoutes>;

export type BaseVariant = VariantOf<ShopAdminRoutes>;

export type BaseVariantChanges = VariantChangesOf<ShopAdminRoutes>;

export type BaseProductOption = ResponseOf<
  ShopAdminRoutes['listProductOptions']
>['options'][number];

export interface ProductFormSectionProps<
  TProduct,
  TChanges,
> extends FormSectionProps<TChanges> {
  product: TProduct;
}

export interface VariantFormSectionProps<
  TVariant,
  TChanges,
> extends FormSectionProps<TChanges> {
  variant: TVariant;
}

/** The pages about products, and the components in them that an app can replace. */
export interface ProductPages<R extends AnyAdminRoutes> {
  pages: { productList: Page; productCreate: Page; productDetail: Page };

  slots: {
    ProductCard: Slot<{ product: ListedProductOf<R> }>;
    ProductFormSection: SectionSlot<
      ProductFormSectionProps<ProductOf<R>, ProductChangesOf<R>>,
      PluginFormSections<ProductOf<R>, ProductChangesOf<R>, BaseProductChanges>
    >;

    /** Only for variants there are: a new one has no plugins' data yet. */
    VariantFormSection: SectionSlot<
      VariantFormSectionProps<VariantOf<R>, VariantChangesOf<R>>,
      PluginFormSections<VariantOf<R>, VariantChangesOf<R>, BaseVariantChanges>
    >;
  };
}
