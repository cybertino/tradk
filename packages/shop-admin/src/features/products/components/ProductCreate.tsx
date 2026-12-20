import {
  MarkdownInput,
  PageTitle,
  TextInput,
  useAction,
  useAdmin,
  useForm,
  useSidePanel,
} from '@tradk/admin-react';
import { useState } from 'react';

import { GeneratedInput } from '../../../components/GeneratedInput.js';
import { PageColumns } from '../../../components/PageColumns.js';
import { PageForm } from '../../../components/PageForm.js';
import type { ShopAdminRoutes } from '../../../routes.js';
import { moved } from '../../../utils/moved.js';
import type { BaseProductOption } from '../product.types.js';
import type { PanelImage } from '../utils/images.js';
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
import { slugOf } from '../../../utils/slugOf.js';
import { ImagesPanel } from './ImagesPanel.js';
import { NewProductDetails } from './NewProductDetails.js';
import { OptionsView } from './OptionsView.js';
import { VariantFlyout } from './VariantFlyout.js';
import { VariantMatrix } from './VariantMatrix.js';
import { VariantRows } from './VariantRows.js';

interface NewProductFields {
  name: string;
  slug: string;
  description: string;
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
  const { name = '', description = '', active = true } = changes;
  const slug = changes.slug ?? slugOf(name);

  const { images, ...editImages } = useDraftImages();
  const { open } = useSidePanel();
  const { draft, selected, editing, ...edit } = useDraft();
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
      body: {
        name,
        slug,
        description: description || null,
        active,
        images: images.map(({ url, alt }) => ({ url, alt })),
        ...newProductOf(draft, slug),
      },
    });

    if (error) {
      fail(error, {
        slug: 'Another product has this slug.',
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

      <PageColumns
        aside={
          <ImagesPanel
            images={images}
            onAdd={editImages.add}
            onMove={editImages.move}
            onAltChange={editImages.changeAlt}
            onRemove={editImages.remove}
          />
        }
      >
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
          <GeneratedInput
            label="Slug"
            value={slug}
            error={errors.fields.slug}
            onChange={(value) => change({ slug: value })}
            onRegenerate={() => change({ slug: undefined })}
          />
          <MarkdownInput
            label="Description"
            value={description}
            error={errors.fields.description}
            onChange={(value) => change({ description: value })}
          />
        </PageForm>
      </PageColumns>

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
          onCreate={(place) => edit.select(edit.create([place]))}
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

      {differ && (
        <VariantFlyout
          open={editing}
          onClose={edit.close}
          onClosed={edit.deselect}
          options={options}
          selected={selected}
          slug={slug}
          removable={selected.length < draft.variants.length}
          onChange={(values) => edit.change(selectedIds, values)}
          onRemove={() => {
            edit.remove(selectedIds);
            edit.close();
          }}
        />
      )}
    </>
  );
}

/** The images that the product will have. Their files are stored already. */
function useDraftImages() {
  const [images, setImages] = useState<PanelImage[]>([]);

  return {
    images,
    // Others may have been added while the files were stored
    add: (urls: string[]) =>
      setImages((current) => [
        ...current,
        ...urls.map((url) => ({ id: url, url, alt: null })),
      ]),
    move: (from: number, to: number) => setImages(moved(images, from, to)),
    changeAlt: (id: string, alt: string | null) =>
      setImages(
        images.map((image) => (image.id === id ? { ...image, alt } : image)),
      ),
    remove: (id: string) =>
      setImages(images.filter((image) => image.id !== id)),
  };
}

/** The options and variants, and which variants are selected. They're edited until that's closed. */
function useDraft() {
  const [draft, setDraft] = useState(newDraft);
  const [ids, setIds] = useState<string[]>([]);
  const [editing, setEditing] = useState(false);
  const selected = draft.variants.filter(({ id }) => ids.includes(id));

  function select(next: string[]): void {
    setIds(next);
    setEditing(next.length > 0);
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
    editing: editing && selected.length > 0,
    select,
    close: () => setEditing(false),
    deselect: () => setIds([]),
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
