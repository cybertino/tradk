import {
  ConfirmButton,
  ErrorMessage,
  MarkdownInput,
  PageTitle,
  SidePanelActions,
  SidePanelGroup,
  Switch,
  TextInput,
  useAction,
  useAdmin,
  useForm,
} from '@tradk/admin-react';
import type { ComponentType } from 'react';

import { GeneratedInput } from '../../../components/GeneratedInput.js';
import { PageColumns } from '../../../components/PageColumns.js';
import { PageForm } from '../../../components/PageForm.js';
import type { ShopAdminRoutes } from '../../../routes.js';
import type {
  BaseProduct,
  BaseProductChanges,
  ProductFormSectionProps,
} from '../product.types.js';
import { slugOf } from '../../../utils/slugOf.js';
import { ProductImages } from './ProductImages.js';
import { VariantList, type VariantListProps } from './VariantList.js';

interface ProductFormProps {
  product: BaseProduct;
  routes: ShopAdminRoutes;
  FormSection: ComponentType<
    ProductFormSectionProps<BaseProduct, BaseProductChanges>
  >;
}

export interface ProductDetailProps extends ProductFormProps {
  VariantFormSection: VariantListProps['FormSection'];
}

/** Each part is saved on its own. */
export function ProductDetail({
  product,
  routes,
  FormSection,
  VariantFormSection,
}: ProductDetailProps) {
  return (
    <>
      <PageTitle>{product.name}</PageTitle>
      <PageColumns aside={<ProductImages product={product} routes={routes} />}>
        <ProductForm
          product={product}
          routes={routes}
          FormSection={FormSection}
        />
      </PageColumns>
      <VariantList
        product={product}
        routes={routes}
        FormSection={VariantFormSection}
      />
      <ProductVisibility product={product} routes={routes} />
      <DeleteProduct product={product} routes={routes} />
    </>
  );
}

function ProductForm({ product, routes, FormSection }: ProductFormProps) {
  const { run, running } = useAction(routes.updateProduct);
  const { changes, change, changed, errors, fail, reset } =
    useForm<BaseProductChanges>();
  const values = { ...product, ...changes };

  async function save(): Promise<void> {
    const [, error] = await run({ params: { id: product.id }, body: changes });

    if (error) {
      fail(error, { slug: 'Another product has this slug.' });
    } else {
      reset();
    }
  }

  return (
    <PageForm
      submit="Save"
      disabled={running}
      changed={changed}
      error={errors.form}
      onSubmit={save}
      onDiscard={reset}
    >
      <TextInput
        label="Name"
        value={values.name}
        error={errors.fields.name}
        onChange={(name) => change({ name })}
      />
      <GeneratedInput
        label="Slug"
        // Locked again once it's saved
        key={product.slug}
        value={values.slug}
        error={errors.fields.slug}
        onChange={(slug) => change({ slug })}
        onRegenerate={() => change({ slug: slugOf(values.name) })}
      />

      <MarkdownInput
        label="Description"
        value={values.description ?? ''}
        error={errors.fields.description}
        onChange={(description) => change({ description: description || null })}
      />

      <FormSection product={product} changes={changes} onChange={change} />
    </PageForm>
  );
}

type ProductPanelProps = Pick<ProductFormProps, 'product' | 'routes'>;

function ProductVisibility({ product, routes }: ProductPanelProps) {
  const { id, active } = product;
  const { errors, fail, reset } = useForm();
  const { run, running } = useAction(routes.updateProduct);

  async function save(shown: boolean): Promise<void> {
    const [, error] = await run({ params: { id }, body: { active: shown } });

    if (error) {
      fail(error);
    } else {
      reset();
    }
  }

  return (
    <SidePanelGroup title="Visibility">
      <Switch
        label="Enabled"
        checked={active}
        disabled={running}
        onChange={save}
      />

      {errors.form && <ErrorMessage message={errors.form} />}
    </SidePanelGroup>
  );
}

function DeleteProduct({ product, routes }: ProductPanelProps) {
  const { navigate } = useAdmin();
  const { errors, fail } = useForm();
  const { run, running } = useAction(routes.deleteProduct, {
    onSuccess: () => navigate('/products'),
  });

  async function remove(): Promise<void> {
    const [, error] = await run({ params: { id: product.id } });

    if (error?.code === 'IN_USE') {
      fail({
        ...error,
        message:
          "It's in carts or orders, so it can't be deleted. Disable it instead.",
      });
    } else if (error) {
      fail(error);
    }
  }

  return (
    <SidePanelGroup title="Delete">
      {errors.form && <ErrorMessage message={errors.form} />}

      <SidePanelActions>
        <ConfirmButton
          confirm="Delete with its variants"
          disabled={running}
          onConfirm={remove}
        >
          Delete product
        </ConfirmButton>
      </SidePanelActions>
    </SidePanelGroup>
  );
}
