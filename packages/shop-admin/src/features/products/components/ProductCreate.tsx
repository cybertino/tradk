import {
  MarkdownInput,
  PageTitle,
  TextInput,
  type UploadedFile,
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
  isComplete,
  newDraft,
  newProductOf,
  optionsWithValues,
  type ValueIds,
  type VariantFields,
  withOptions,
  withVariantsAt,
} from '../utils/productDraft.js';
import { slugOf } from '../../../utils/slugOf.js';
import type { FacetChoice } from '../utils/facetChoices.js';
import { FacetsView } from './FacetsView.js';
import { ImagesPanel } from './ImagesPanel.js';
import { ProductSettings } from './ProductSettings.js';
import { OptionsView } from './OptionsView.js';
import { VariantsEditor } from './VariantsEditor.js';

interface NewProductFields {
  name: string;
  slug: string;
  description: string;
  active: boolean;
  facetValues: FacetChoice[];
}

interface ProductCreateProps {
  /** The shared ones. */
  options: BaseProductOption[];
  routes: ShopAdminRoutes;
}

/** Asks for a product's name, what its variants differ by, and the variants. Nothing is stored before all of it is. */
export function ProductCreate({ options: shared, routes }: ProductCreateProps) {
  const { navigate } = useAdmin();
  const { run, running } = useAction(routes.createProduct, {
    onSuccess: ({ id }) => navigate(`/products/${id}`),
  });
  const { changes, change, errors, fail } = useForm<NewProductFields>();
  const {
    name = '',
    description = '',
    active = true,
    facetValues = [],
  } = changes;
  const slug = changes.slug ?? slugOf(name);

  const { images, ...editImages } = useDraftImages();
  const { open } = useSidePanel();
  const { draft, ...edit } = useDraft();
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
        facetValues,
        images: images.map(({ id, alt }) => ({ assetId: id, alt })),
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

      {differ && (
        <VariantsEditor
          options={options}
          variants={draft.variants}
          slug={slug}
          onCreate={edit.create}
          onChange={edit.change}
          onRemove={edit.remove}
        />
      )}

      <ProductSettings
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

      <FacetsView
        route={routes.listFacets}
        choices={facetValues}
        onChange={(value) => change({ facetValues: value })}
      />
    </>
  );
}

/** The images that the product will have, with the ids of their files, which are stored already. */
function useDraftImages() {
  const [images, setImages] = useState<PanelImage[]>([]);

  return {
    images,
    // Others may have been added while the files were stored
    add: (files: UploadedFile[]) =>
      setImages((current) => [
        ...current,
        ...files.map(({ id, url }) => ({ id, url, alt: null })),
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

/** The options and variants. */
function useDraft() {
  const [draft, setDraft] = useState(newDraft);

  /** Returns the ids of the new variants. */
  function create(places: ValueIds[]): string[] {
    const next = withVariantsAt(draft, places);

    setDraft(next);

    return next.variants.slice(draft.variants.length).map(({ id }) => id);
  }

  return {
    draft,
    create,
    setOptions: (options: DraftOption[]) =>
      setDraft(withOptions(draft, options)),
    change: (ids: string[], values: VariantFields) =>
      setDraft({
        ...draft,
        variants: draft.variants.map((variant) =>
          ids.includes(variant.id) ? { ...variant, ...values } : variant,
        ),
      }),
    remove: (ids: string[]) =>
      setDraft({
        ...draft,
        variants: draft.variants.filter(({ id }) => !ids.includes(id)),
      }),
  };
}
