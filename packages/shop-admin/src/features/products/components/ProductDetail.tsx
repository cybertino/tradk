import {
  ConfirmButton,
  ErrorMessage,
  MarkdownInput,
  PageActions,
  PageTitle,
  TextInput,
  useAction,
  useAdmin,
  useForm,
  useSidePanel,
  useSource,
  useUnsavedChanges,
} from '@tradk/admin-react';
import { Trash2Icon } from 'lucide-react';
import { type ComponentType, useState } from 'react';

import { GeneratedInput } from '../../../components/GeneratedInput.js';
import { PageColumns } from '../../../components/PageColumns.js';
import { PageForm } from '../../../components/PageForm.js';
import type { ShopAdminRoutes } from '../../../routes.js';
import { slugOf } from '../../../utils/slugOf.js';
import { useVariantEdits } from '../hooks/useVariantEdits.js';
import type {
  BaseProduct,
  BaseProductChanges,
  ProductFormSectionProps,
} from '../product.types.js';
import { choicesOf } from '../utils/facetChoices.js';
import { optionsWithValues } from '../utils/productDraft.js';
import { changesOf } from '../utils/productEdits.js';
import { FacetsView } from './FacetsView.js';
import { OptionsView } from './OptionsView.js';
import { ProductImages } from './ProductImages.js';
import { ProductSettings } from './ProductSettings.js';
import { VariantExtras, type VariantExtrasProps } from './VariantExtras.js';
import { VariantsEditor } from './VariantsEditor.js';

export interface ProductDetailProps {
  product: BaseProduct;
  routes: ShopAdminRoutes;
  FormSection: ComponentType<
    ProductFormSectionProps<BaseProduct, BaseProductChanges>
  >;
  VariantFormSection: VariantExtrasProps['FormSection'];
}

/** As the page for a new product. Everything is saved together, only images are at once. */
export function ProductDetail({
  product,
  routes,
  FormSection,
  VariantFormSection,
}: ProductDetailProps) {
  const { form, edits, problem, saving, save, discard } = useProductEdits(
    product,
    routes,
  );
  const { changes, change, errors } = form;
  const { variants } = edits;
  const options = optionsWithValues(edits.options);
  const values = { ...product, ...changes };
  const only = options.length === 0 ? variants[0] : undefined;
  const changed = form.changed || edits.changed;
  const { data: shared } = useSource(routes.listProductOptions, {});

  useUnsavedChanges(changed);

  function moreFields(id: string) {
    const variant = product.variants.find((other) => other.id === id);

    return (
      variant && (
        <VariantExtras
          variant={variant}
          changes={changesOf(edits.changes[id] ?? {})}
          onChange={(more) => edits.change([id], more)}
          FormSection={VariantFormSection}
        />
      )
    );
  }

  return (
    <>
      <PageTitle>{product.name}</PageTitle>

      <DeleteProduct product={product} routes={routes} />

      <PageColumns aside={<ProductImages product={product} routes={routes} />}>
        <PageForm
          submit="Save"
          disabled={saving}
          incomplete={
            values.name === '' ||
            values.slug === '' ||
            !edits.isComplete(values.slug)
          }
          changed={changed}
          error={errors.form ?? problem}
          onSubmit={save}
          onDiscard={discard}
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
            onChange={(description) =>
              change({ description: description || null })
            }
          />

          <FormSection product={product} changes={changes} onChange={change} />
        </PageForm>
      </PageColumns>

      {options.length > 0 && (
        <VariantsEditor
          options={options}
          variants={variants}
          slug={values.slug}
          onCreate={edits.create}
          onChange={edits.change}
          onRemove={edits.remove}
          moreFields={moreFields}
        />
      )}

      <ProductSettings
        active={values.active}
        onActiveChange={(active) => change({ active })}
        variant={only}
        slug={values.slug}
        errors={{ price: only?.price === null ? 'Enter a price.' : undefined }}
        onVariantChange={(more) => edits.change([only!.id], more)}
      >
        {only && moreFields(only.id)}
      </ProductSettings>

      <OptionsView
        shared={shared?.options ?? []}
        options={edits.options}
        onChange={edits.setOptions}
      />

      <FacetsView
        route={routes.listFacets}
        choices={changes.facetValues ?? choicesOf(product)}
        onChange={(facetValues) => change({ facetValues })}
      />
    </>
  );
}

/** The product's own fields and its variants, which one button saves. */
function useProductEdits(product: BaseProduct, routes: ShopAdminRoutes) {
  const { run } = useAction(routes.updateProduct);
  const form = useForm<BaseProductChanges>();
  const edits = useVariantEdits(product, routes);
  const { open } = useSidePanel();
  const [problem, setProblem] = useState<string>();
  const [saving, setSaving] = useState(false);

  /** Whether it worked. */
  async function saveProduct(): Promise<boolean> {
    if (!form.changed) {
      return true;
    }

    const [, error] = await run({
      params: { id: product.id },
      body: form.changes,
    });

    if (error) {
      form.fail(error, { slug: 'Another product has this slug.' });
      return false;
    }

    form.reset();

    return true;
  }

  async function saveVariants(): Promise<void> {
    const refused = await edits.save(form.changes.slug ?? product.slug);

    setProblem(refused);

    // The only variant's fields are there
    if (refused && edits.options.length === 0) {
      open();
    }
  }

  async function save(): Promise<void> {
    setSaving(true);

    try {
      if (await saveProduct()) {
        await saveVariants();
      }
    } finally {
      setSaving(false);
    }
  }

  function discard(): void {
    form.reset();
    edits.discard();
    setProblem(undefined);
  }

  return { form, edits, problem, saving, save, discard };
}

function DeleteProduct({
  product,
  routes,
}: Pick<ProductDetailProps, 'product' | 'routes'>) {
  const { navigate } = useAdmin();
  const { errors, fail } = useForm();
  const { run, running } = useAction(routes.deleteProduct, {
    onSuccess: () => navigate('/products', { force: true }),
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
    <>
      <PageActions>
        <ConfirmButton
          icon={<Trash2Icon />}
          question={`Delete "${product.name}"?`}
          confirm="Delete with its variants"
          intent="danger"
          disabled={running}
          onConfirm={remove}
        >
          Delete
        </ConfirmButton>
      </PageActions>

      {errors.form && <ErrorMessage message={errors.form} />}
    </>
  );
}
