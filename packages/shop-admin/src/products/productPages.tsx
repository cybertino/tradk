import {
  Button,
  definePage,
  defineSectionSlot,
  defineSlot,
  useAdmin,
  type SectionSlot,
  type Slot,
} from '@tradk/admin-react';
import type { ShopAdminRoutes } from '../routes.js';

import type { AnyAdminRoutes } from '../shared/contract.js';
import { listLocation, ListPage } from '../shared/ListPage.js';
import { pluginFormSectionProps } from '../shared/pluginSections.js';
import { DefaultProductCard } from './ProductCard.js';
import { ProductCreate } from './ProductCreate.js';
import { ProductDetail } from './ProductDetail.js';
import type {
  BaseProduct,
  BaseProductChanges,
  BaseVariant,
  BaseVariantChanges,
  ProductFormSectionProps,
  ProductPages,
  VariantFormSectionProps,
} from './products.types.js';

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
    nav: { section: 'Catalog', title: 'Products' },
    source: routes.listProducts,
    input: (location) => ({ query: listLocation(location) }),
    transform: ({ data }, location) => ({ ...data, ...listLocation(location) }),

    component: ({ products, ...list }) => (
      <ListPage
        title="Products"
        path={PATH}
        actions={<NewProductButton />}
        {...list}
      >
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </ListPage>
    ),
  });

  const productCreate = definePage({
    path: `${PATH}/new`,
    source: routes.listFacets,
    transform: ({ data }) => data,
    component: ({ facets }) => (
      <ProductCreate facets={facets} route={routes.createProduct} />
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

function NewProductButton() {
  const { navigate } = useAdmin();

  return (
    <Button intent="primary" onPress={() => navigate(`${PATH}/new`)}>
      New product
    </Button>
  );
}
