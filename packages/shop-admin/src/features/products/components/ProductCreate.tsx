import {
  PageTitle,
  TextInput,
  useAction,
  useAdmin,
  useForm,
  useSidePanel,
} from '@tradk/admin-react';
import { useState } from 'react';

import { PageForm } from '../../../components/PageForm.js';
import type { ShopAdminRoutes } from '../../../routes.js';
import type { BaseProductOption } from '../product.types.js';
import {
  type DraftOption,
  type DraftVariant,
  isComplete,
  newDraft,
  newProductOf,
  optionsWithValues,
  type ValueIds,
  withOptions,
  withVariantsAt,
} from '../utils/productDraft.js';
import { slugOf } from '../utils/slugOf.js';
import { NewProductDetails } from './NewProductDetails.js';
import { OptionsView } from './OptionsView.js';
import { VariantMatrix } from './VariantMatrix.js';
import { VariantRows } from './VariantRows.js';
import { VARIANT_VIEW, VariantView } from './VariantView.js';

interface NewProductFields {
  name: string;
  slug: string;
  active: boolean;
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
  const { name = '', active = true } = changes;
  const slug = changes.slug ?? slugOf(name);

  const { open } = useSidePanel();
  const { draft, selected, ...edit } = useDraft();
  const selectedIds = selected.map(({ id }) => id);
  const options = optionsWithValues(draft.options);
  const differ = options.length > 0;
  const only = differ ? undefined : draft.variants[0]!;
  const complete = name !== '' && slug !== '' && isComplete(draft, slug);

  // Its price can be out of sight, so it's asked for instead of only disabling the button
  const [priceAsked, setPriceAsked] = useState(false);
  const needsPrice = only?.price === null;
  const priceError =
    needsPrice && priceAsked ? 'Enter a price.' : errors.fields.price;

  function submit(): void {
    if (needsPrice) {
      setPriceAsked(true);
      open();
    } else {
      void create();
    }
  }

  async function create(): Promise<void> {
    const [, error] = await run({
      body: { name, slug, active, ...newProductOf(draft, slug) },
    });

    if (error) {
      fail(error, {
        slug: 'Another product has this address.',
        sku: 'Another variant has this SKU.',
      });

      if (
        only &&
        error.code === 'ALREADY_EXISTS' &&
        error.details.fields.includes('sku')
      ) {
        open();
      }
    }
  }

  return (
    <>
      <PageTitle>New product</PageTitle>

      <PageForm
        submit="Create"
        disabled={
          running || (needsPrice ? name === '' || slug === '' : !complete)
        }
        error={errors.form ?? (differ ? errors.fields.sku : undefined)}
        onSubmit={submit}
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
      </PageForm>

      {options.length === 1 && (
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
      )}

      {options.length > 1 && (
        <VariantMatrix
          options={options}
          variants={draft.variants}
          selected={selectedIds}
          onSelect={edit.select}
          onCreate={(places) => edit.select(edit.create(places))}
        />
      )}

      <NewProductDetails
        active={active}
        onActiveChange={(value) => change({ active: value })}
        variant={only}
        slug={slug}
        errors={{ ...errors.fields, price: priceError }}
        onVariantChange={(values) => edit.change([only!.id], values)}
      />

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
