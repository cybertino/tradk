import {
  definePage,
  defineSectionSlot,
  defineSlot,
  type SectionSlot,
  type Slot,
} from '@tradk/admin-react';

import type { AnyAdminRoutes } from '../../contract.types.js';
import type { ShopAdminRoutes } from '../../routes.js';
import { CATALOG } from '../../utils/navigation.js';
import { pluginFormSectionProps } from '../../utils/plugins.js';
import { listQueryOf } from '../../utils/routes.js';
import { DefaultProductCard } from './components/ProductCard.js';
import { ProductCreate } from './components/ProductCreate.js';
import { ProductDetail } from './components/ProductDetail.js';
import { ProductList } from './components/ProductList.js';
import type {
  BaseProduct,
  BaseProductChanges,
  BaseVariant,
  BaseVariantChanges,
  ProductFormSectionProps,
  ProductPages,
  VariantFormSectionProps,
} from './product.types.js';
import { filterOf, queryOf } from './utils/productFilter.js';

const PATH = '/products';

/** The pages about products, for the app's contract: its plugins' columns are in the components' props. */
export function productPages<R extends AnyAdminRoutes>(
  appRoutes: R,
): ProductPages<R> {
  // Inside, only the shop's own fields matter
  const routes = appRoutes as unknown as ShopAdminRoutes;

  const ProductCard = defineSlot('ProductCard', DefaultProductCard);

  const ProductFormSection = defineSectionSlot<
    ProductFormSectionProps<BaseProduct, BaseProductChanges>
  >('ProductFormSection', ({ product, ...form }, key) =>
    pluginFormSectionProps(product, form, key),
  );

  const VariantFormSection = defineSectionSlot<
    VariantFormSectionProps<BaseVariant, BaseVariantChanges>
  >('VariantFormSection', ({ variant, ...form }, key) =>
    pluginFormSectionProps(variant, form, key),
  );

  const productList = definePage({
    path: PATH,
    nav: { section: CATALOG, title: 'Products' },
    source: routes.listProducts,
    input: (location) => ({
      query: {
        ...queryOf(filterOf(location)),
        page: listQueryOf(location).page,
      },
    }),
    transform: ({ data }, location) => ({
      ...data,
      filter: filterOf(location),
      page: listQueryOf(location).page,
    }),

    component: ({ products, ...list }) => (
      <ProductList path={PATH} facetsRoute={routes.listFacets} {...list}>
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </ProductList>
    ),
  });

  const productCreate = definePage({
    path: `${PATH}/new`,
    source: routes.listProductOptions,
    transform: ({ data }) => data,
    component: ({ options }) => (
      <ProductCreate options={options} routes={routes} />
    ),
  });

  const productDetail = definePage({
    path: `${PATH}/:id`,
    source: routes.getProduct,
    input: ({ params }) => ({ params: { id: params.id! } }),
    transform: ({ data }) => ({ product: data }),

    component: ({ product }) => (
      <ProductDetail
        product={product}
        routes={routes}
        FormSection={ProductFormSection}
        VariantFormSection={VariantFormSection}
      />
    ),
  });

  return {
    pages: { productList, productCreate, productDetail },

    slots: {
      ProductCard: ProductCard as Slot,
      ProductFormSection: ProductFormSection as SectionSlot,
      VariantFormSection: VariantFormSection as SectionSlot,
    },
  };
}
