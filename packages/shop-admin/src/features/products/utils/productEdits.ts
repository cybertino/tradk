import type { BodyOf } from '../../../contract.types.js';
import type { ShopAdminRoutes } from '../../../routes.js';
import type {
  BaseProduct,
  BaseVariant,
  BaseVariantChanges,
} from '../product.types.js';
import {
  codesOf,
  type DraftOption,
  type DraftVariant,
  newOptionOf,
  newVariantOf,
  ownOption,
  sharedOption,
  type ValueIds,
} from './productDraft.js';

/** What was changed in a variant that exists. The price is `null` while it's empty. */
export type VariantEdits = Omit<
  BaseVariantChanges,
  'price' | 'optionValueIds'
> & { price?: number | null };

export function optionsOf({ options }: BaseProduct): DraftOption[] {
  return options.map(({ option }) =>
    option.productId === null ? sharedOption(option) : ownOption(option),
  );
}

/** A variant that exists, as it would be with the changes. */
export function editedVariant(
  variant: BaseVariant,
  edits: VariantEdits = {},
  /** Its values, if the product's options were changed. */
  place?: ValueIds,
): DraftVariant {
  const { id, sku, price, stock, reserved, active, unavailable } = variant;

  return {
    id,
    valueIds:
      place ??
      Object.fromEntries(
        variant.optionValues.map((value) => [value.optionId, value.id]),
      ),
    sku,
    price,
    stock,
    reserved,
    active,
    unavailable,
    ...edits,
  };
}

/** As the route takes it, which has no empty price. */
export function changesOf({
  price,
  ...edits
}: VariantEdits): BaseVariantChanges {
  return typeof price === 'number' ? { ...edits, price } : edits;
}

type OptionsChange = BodyOf<ShopAdminRoutes['setProductOptions']>;

interface Rearranged {
  options: DraftOption[];
  /** The variants that stay, the new ones, and the ids of those to delete. */
  kept: DraftVariant[];
  created: DraftVariant[];
  removed: string[];
  slug: string;
}

/** As `setProductOptions` takes it. */
export function optionsChangeOf(
  product: BaseProduct,
  { options, kept, created, removed, slug }: Rearranged,
): OptionsChange {
  return {
    options: options.map((option) => optionChangeOf(product, option)),
    variants: kept.map(({ id, valueIds }) => ({
      id,
      options: codesOf(options, valueIds),
    })),
    newVariants: created.map((variant) => newVariantOf(variant, options, slug)),
    deletedVariantIds: removed,
  };
}

/** The product's own option with its id, and those of the values it has. Any other is as in a new product. */
function optionChangeOf(
  product: BaseProduct,
  draft: DraftOption,
): OptionsChange['options'][number] {
  const option = newOptionOf(draft);
  const own = product.options.find(
    (other) => other.option.id === draft.id && other.option.productId !== null,
  )?.option;

  if (!own || 'optionId' in option) {
    return option;
  }

  return {
    id: own.id,
    name: option.name,
    values: option.values.map((value, i) => ({
      ...value,
      id: own.values.find(({ id }) => id === draft.values[i]!.id)?.id,
    })),
  };
}

/** What staff can do about what the shop refuses. */
const MESSAGES: Record<string, string> = {
  ALREADY_EXISTS: 'Another variant has this SKU.',
  LIST_CHANGED: 'The variants have changed in the meantime. Try again.',
  LAST_VARIANT: "A product needs a variant, so its last one can't be deleted.",
  VARIANT_OPTIONS_TAKEN: 'Another variant has the same options.',
};

export function messageOf(error: { code: string; message: string }): string {
  return MESSAGES[error.code] ?? error.message;
}
