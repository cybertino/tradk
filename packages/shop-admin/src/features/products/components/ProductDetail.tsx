import {
  Checkbox,
  ConfirmButton,
  TextInput,
  useAction,
  useAdmin,
  useForm,
} from '@tradk/admin-react';
import { Card } from '@tradk/admin-react/primitives';
import type { ComponentType, FormEvent } from 'react';

import { FormActions } from '../../../components/FormActions.js';
import { PageTitle } from '../../../components/PageTitle.js';
import { Section } from '../../../components/Section.js';
import type { ShopAdminRoutes } from '../../../routes.js';
import type {
  BaseProduct,
  BaseProductChanges,
  ProductFormSectionProps,
} from '../product.types.js';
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
      <ProductForm
        product={product}
        routes={routes}
        FormSection={FormSection}
      />
      <VariantList
        product={product}
        routes={routes}
        FormSection={VariantFormSection}
      />
      <DeleteProduct product={product} routes={routes} />
    </>
  );
}

function ProductForm({ product, routes, FormSection }: ProductFormProps) {
  const { run, running } = useAction(routes.updateProduct);
  const { changes, change, changed, errors, fail, reset } =
    useForm<BaseProductChanges>();
  const values = { ...product, ...changes };

  async function save(event: FormEvent): Promise<void> {
    event.preventDefault();

    const [, error] = await run({ params: { id: product.id }, body: changes });

    if (error) {
      fail(error, { slug: 'Another product has this address.' });
    } else {
      reset();
    }
  }

  return (
    <Card className="max-w-2xl">
      <form className="grid gap-4" onSubmit={save}>
        <TextInput
          label="Name"
          value={values.name}
          error={errors.fields.name}
          onChange={(name) => change({ name })}
        />
        <TextInput
          label="Address"
          value={values.slug}
          error={errors.fields.slug}
          onChange={(slug) => change({ slug })}
        />

        <TextInput
          label="Description"
          multiline
          value={values.description ?? ''}
          error={errors.fields.description}
          onChange={(description) =>
            change({ description: description || null })
          }
        />

        <Checkbox
          label="Shown in the shop"
          checked={values.active}
          onChange={(active) => change({ active })}
        />
        <FormSection product={product} changes={changes} onChange={change} />
        <FormActions
          submit="Save"
          disabled={running || !changed}
          error={errors.form}
        />
      </form>
    </Card>
  );
}

function DeleteProduct({
  product,
  routes,
}: Pick<ProductFormProps, 'product' | 'routes'>) {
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
          "It's in carts or orders, so it can't be deleted. Hide it instead.",
      });
    } else if (error) {
      fail(error);
    }
  }

  return (
    <Section>
      <div className="flex items-center gap-2">
        <ConfirmButton
          confirm="Delete with its variants"
          disabled={running}
          onConfirm={remove}
        >
          Delete product
        </ConfirmButton>

        {errors.form && (
          <span className="text-sm text-destructive" role="alert">
            {errors.form}
          </span>
        )}
      </div>
    </Section>
  );
}
