import {
  MoneyInput,
  PageTitle,
  TextInput,
  useAction,
  useAdmin,
  useForm,
  useSidePanel,
} from '@tradk/admin-react';
import { useState } from 'react';

import { PageForm } from '../../../components/PageForm.js';
import { Section } from '../../../components/Section.js';
import type { ShopAdminRoutes } from '../../../routes.js';
import type { BaseProductOption } from '../product.types.js';
import {
  type DraftOption,
  type DraftVariant,
  isComplete,
  newDraft,
  newProductOf,
  optionsWithValues,
  skuOf,
  type ValueIds,
  withOptions,
  withVariantsAt,
} from '../utils/productDraft.js';
import { slugOf } from '../utils/slugOf.js';
import { OptionsView } from './OptionsView.js';
import { StockInput } from './StockInput.js';
import { VariantMatrix } from './VariantMatrix.js';
import { VariantRows } from './VariantRows.js';
import { VARIANT_VIEW, VariantView } from './VariantView.js';

interface NewProductFields {
  name: string;
  slug: string;
}

interface ProductCreateProps {
  /** The shared ones. */
  options: BaseProductOption[];
  route: ShopAdminRoutes['createProduct'];
}

/** Asks for a product's name, what its variants differ by, and the variants. Nothing is stored before all of it is. */
export function ProductCreate({ options: shared, route }: ProductCreateProps) {
  const { navigate } = useAdmin();
  const { run, running } = useAction(route, {
    onSuccess: ({ id }) => navigate(`/products/${id}`),
  });
  const { changes, change, errors, fail } = useForm<NewProductFields>();
  const { name = '' } = changes;
  const slug = changes.slug ?? slugOf(name);

  const { draft, selected, ...edit } = useDraft();
  const selectedIds = selected.map(({ id }) => id);
  const options = optionsWithValues(draft.options);
  const differ = options.length > 0;
  const complete = name !== '' && slug !== '' && isComplete(draft, slug);

  async function create(): Promise<void> {
    const [, error] = await run({
      body: { name, slug, ...newProductOf(draft, slug) },
    });

    if (error) {
      fail(error, {
        slug: 'Another product has this address.',
        sku: 'Another variant has this SKU.',
      });
    }
  }

  return (
    <>
      <PageTitle>New product</PageTitle>

      <PageForm
        submit="Create"
        disabled={running || !complete}
        error={errors.form ?? (differ ? errors.fields.sku : undefined)}
        onSubmit={create}
      >
        <TextInput
          label="Name"
          value={name}
          error={errors.fields.name}
          onChange={(value) => change({ name: value })}
        />
        <TextInput
          label="Address"
          value={slug}
          error={errors.fields.slug}
          onChange={(value) => change({ slug: value })}
        />

        {!differ && (
          <OnlyVariant
            variant={draft.variants[0]!}
            slug={slug}
            errors={errors.fields}
            onChange={(values) => edit.change([draft.variants[0]!.id], values)}
          />
        )}
      </PageForm>

      {differ && (
        <Section title="Variants">
          {options.length === 1 ? (
            <VariantRows
              option={options[0]!}
              variants={draft.variants}
              slug={slug}
              selected={selectedIds}
              onSelect={edit.select}
              onCreate={edit.create}
              onChange={(id, values) => edit.change([id], values)}
              onRemove={(id) => edit.remove([id])}
            />
          ) : (
            <VariantMatrix
              options={options}
              variants={draft.variants}
              selected={selectedIds}
              onSelect={edit.select}
              onCreate={(places) => edit.select(edit.create(places))}
            />
          )}
        </Section>
      )}

      <OptionsView
        shared={shared}
        options={draft.options}
        onChange={edit.setOptions}
      />

      {differ && selected.length > 0 && (
        <VariantView
          options={options}
          selected={selected}
          slug={slug}
          removable={selected.length < draft.variants.length}
          onChange={(values) => edit.change(selectedIds, values)}
          onRemove={() => edit.remove(selectedIds)}
        />
      )}
    </>
  );
}

/** The options and variants, and which variants are selected. Selecting some shows them in the side panel. */
function useDraft() {
  const { open } = useSidePanel();
  const [draft, setDraft] = useState(newDraft);
  const [ids, setIds] = useState<string[]>([]);
  const selected = draft.variants.filter(({ id }) => ids.includes(id));

  function select(next: string[]): void {
    setIds(next);

    if (next.length > 0) {
      open(VARIANT_VIEW);
    }
  }

  /** Returns the ids of the new variants. */
  function create(places: ValueIds[]): string[] {
    const next = withVariantsAt(draft, places);

    setDraft(next);

    return next.variants.slice(draft.variants.length).map(({ id }) => id);
  }

  return {
    draft,
    selected,
    select,
    create,
    setOptions: (options: DraftOption[]) =>
      setDraft(withOptions(draft, options)),
    change: (changed: string[], values: Partial<DraftVariant>) =>
      setDraft({
        ...draft,
        variants: draft.variants.map((variant) =>
          changed.includes(variant.id) ? { ...variant, ...values } : variant,
        ),
      }),
    remove: (removed: string[]) =>
      setDraft({
        ...draft,
        variants: draft.variants.filter(({ id }) => !removed.includes(id)),
      }),
  };
}

interface OnlyVariantProps {
  variant: DraftVariant;
  slug: string;
  errors: Record<string, string>;
  onChange(values: Partial<DraftVariant>): void;
}

/** The fields of the one variant that a product without options has. */
function OnlyVariant({ variant, slug, errors, onChange }: OnlyVariantProps) {
  return (
    <>
      <TextInput
        label="SKU"
        value={skuOf(variant, [], slug)}
        error={errors.sku}
        onChange={(sku) => onChange({ sku })}
      />
      <MoneyInput
        label="Price"
        value={variant.price}
        error={errors.price}
        onChange={(price) => onChange({ price })}
      />
      <StockInput
        label="Stock (empty: not tracked)"
        value={variant.stock}
        error={errors.stock}
        onChange={(stock) => onChange({ stock })}
      />
    </>
  );
}
