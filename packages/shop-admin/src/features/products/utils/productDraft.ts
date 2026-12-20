import type { BodyOf } from '../../../contract.types.js';
import type { ShopAdminRoutes } from '../../../routes.js';
import type { BaseProductOption } from '../product.types.js';
import { slugOf } from '../../../utils/slugOf.js';

/** What a product's variants differ by, and the variants, before they're stored. */
export interface ProductDraft {
  options: DraftOption[];
  /** At least one. */
  variants: DraftVariant[];
}

export interface DraftOption {
  id: string;
  /** The shared option it is. Without it, only the product will have it. */
  sharedId?: string;
  /** From its name without it. */
  code?: string;
  name: string;
  values: DraftValue[];
}

export interface DraftValue {
  id: string;
  code?: string;
  name: string;
}

/** The id of a value for each option, by the options' ids. */
export type ValueIds = Record<string, string>;

export interface DraftVariant {
  id: string;
  valueIds: ValueIds;
  /** Suggested without it, see `skuOf()`. */
  sku?: string;
  price: number | null;
  /** `null`: not tracked. */
  stock: number | null;
  /** Shown, but can't be bought. */
  unavailable: boolean;
  /** Only of those that exist: how many of `stock` are for open orders. */
  reserved?: number;
  /** Only of those that exist: whether the shop shows it. */
  active?: boolean;
}

/** What can be changed in a variant, also in several together. */
export type VariantFields = Partial<
  Pick<DraftVariant, 'sku' | 'price' | 'stock' | 'unavailable'>
>;

let lastId = 0;

const newId = () => `draft-${++lastId}`;

export function newDraft(): ProductDraft {
  return {
    options: [],
    variants: [
      {
        id: newId(),
        valueIds: {},
        price: null,
        stock: null,
        unavailable: false,
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------

export function newOption(): DraftOption {
  return { id: newId(), name: '', values: [] };
}

export function sharedOption(option: BaseProductOption): DraftOption {
  return { ...ownOption(option), sharedId: option.id };
}

/** One that only the product has. */
export function ownOption({
  id,
  code,
  name,
  values,
}: BaseProductOption): DraftOption {
  return {
    id,
    code,
    name,
    values: values.map((value) => ({
      id: value.id,
      code: value.code,
      name: value.name,
    })),
  };
}

/** A copy of a shared option that only the product will have. Its variants keep their values. */
export function ownCopy({ sharedId: _, ...option }: DraftOption): DraftOption {
  return option;
}

export function newValue(name = ''): DraftValue {
  return { id: newId(), name };
}

/** As it's kept after typing: without empty values, and with "S, M, L" as three. */
export function tidied(option: DraftOption): DraftOption {
  return {
    ...option,
    name: option.name.trim(),
    values: option.values.flatMap(separated),
  };
}

function separated(value: DraftValue): DraftValue[] {
  const names = value.name
    .split(',')
    .map((name) => name.trim())
    .filter((name) => name !== '');

  return names.map((name, i) =>
    i === 0 ? { ...value, name } : newValue(name),
  );
}

/** Why a product can't have the option as it is. */
export function problemOf(
  option: DraftOption,
  options: DraftOption[],
): string | undefined {
  const codes = option.values.map(codeOf);

  if (codeOf(option) === '' || codes.length === 0 || codes.includes('')) {
    return 'It needs a name, and values with names.';
  }

  if (new Set(codes).size < codes.length) {
    return 'Two of its values are the same.';
  }

  if (options.some((o) => o.id !== option.id && codeOf(o) === codeOf(option))) {
    return 'Another option has this name.';
  }

  return undefined;
}

export function codeOf({
  code,
  name,
}: {
  code?: string;
  name: string;
}): string {
  return code ?? slugOf(name);
}

/** Those the variants can differ by already. */
export function optionsWithValues(options: DraftOption[]): DraftOption[] {
  return options.filter(({ values }) => values.length > 0);
}

// ---------------------------------------------------------------------------
// Variants
// ---------------------------------------------------------------------------

/**
 * The draft with other options. Variants get the first value of a new option,
 * and go away with their value, or if they would be the same as another.
 */
export function withOptions(
  { variants }: ProductDraft,
  options: DraftOption[],
): ProductDraft {
  const used = optionsWithValues(options);
  const fitting = variants.flatMap((variant) => fitted(variant, used));
  const kept = fitting.filter(
    (variant, i) => variantAt(fitting, variant.valueIds) === fitting[i],
  );

  if (kept.length > 0) {
    return { options, variants: kept };
  }

  return { options, variants: fitted({ ...variants[0]!, valueIds: {} }, used) };
}

function fitted(variant: DraftVariant, options: DraftOption[]): DraftVariant[] {
  const valueIds: ValueIds = {};

  for (const { id, values } of options) {
    const valueId = variant.valueIds[id] ?? values[0]!.id;

    if (!values.some((value) => value.id === valueId)) {
      return [];
    }

    valueIds[id] = valueId;
  }

  return [{ ...variant, valueIds }];
}

/** The variant with these values, also if they're only of some options. */
export function variantAt(
  variants: DraftVariant[],
  valueIds: ValueIds,
): DraftVariant | undefined {
  return variants.find((variant) => hasValues(variant.valueIds, valueIds));
}

export function hasValues(valueIds: ValueIds, some: ValueIds): boolean {
  return Object.entries(some).every(([id, value]) => valueIds[id] === value);
}

/** A variant at each place, with the price of the one that's most alike. */
export function withVariantsAt(
  draft: ProductDraft,
  places: ValueIds[],
): ProductDraft {
  const added = places.map((valueIds) => ({
    id: newId(),
    valueIds,
    price: mostAlike(draft.variants, valueIds).price,
    stock: null,
    unavailable: false,
  }));

  return { ...draft, variants: [...draft.variants, ...added] };
}

function mostAlike(variants: DraftVariant[], valueIds: ValueIds): DraftVariant {
  const likeness = (variant: DraftVariant) =>
    Object.entries(valueIds).filter(
      ([id, value]) => variant.valueIds[id] === value,
    ).length;

  return variants.reduce((best, variant) =>
    likeness(variant) > likeness(best) ? variant : best,
  );
}

/** Every way to take a value of each option, in their order. */
export function combinationsOf(options: DraftOption[]): ValueIds[] {
  return options.reduce<ValueIds[]>(
    (combinations, { id, values }) =>
      combinations.flatMap((combination) =>
        values.map((value) => ({ ...combination, [id]: value.id })),
      ),
    [{}],
  );
}

/** "Red / M", in the order of the options. */
export function titleOf(options: DraftOption[], valueIds: ValueIds): string {
  return valuesOf(options, valueIds)
    .map(({ name }) => name)
    .join(' / ');
}

function valuesOf(options: DraftOption[], valueIds: ValueIds): DraftValue[] {
  return options.flatMap(({ id, values }) =>
    values.filter((value) => value.id === valueIds[id]),
  );
}

/** What was typed, or else from the product's slug and the values: `T-SHIRT-RED-M`. */
export function skuOf(
  { sku, valueIds }: DraftVariant,
  options: DraftOption[],
  slug: string,
): string {
  return (
    sku ??
    [slug, ...valuesOf(options, valueIds).map(codeOf)].join('-').toUpperCase()
  );
}

// ---------------------------------------------------------------------------
// Storing it
// ---------------------------------------------------------------------------

type NewProduct = BodyOf<ShopAdminRoutes['createProduct']>;

export function isComplete(
  { options, variants }: ProductDraft,
  slug: string,
): boolean {
  return (
    options.every((option) => !problemOf(option, options)) &&
    variants.every(
      (variant) =>
        variant.price !== null && skuOf(variant, options, slug) !== '',
    )
  );
}

/** The options and variants as `createProduct` takes them. */
export function newProductOf(
  { options, variants }: ProductDraft,
  slug: string,
): Pick<NewProduct, 'options' | 'variants'> {
  return {
    options: options.map(newOptionOf),
    variants: variants.map((variant) =>
      newVariantOf(variant, options, slug),
    ) as NewProduct['variants'],
  };
}

export function newVariantOf(
  variant: DraftVariant,
  options: DraftOption[],
  slug: string,
): NewProduct['variants'][number] {
  return {
    sku: skuOf(variant, options, slug),
    price: variant.price!,
    stock: variant.stock,
    unavailable: variant.unavailable,
    options: codesOf(options, variant.valueIds),
  };
}

export function newOptionOf(
  option: DraftOption,
): NonNullable<NewProduct['options']>[number] {
  if (option.sharedId !== undefined) {
    return { optionId: option.sharedId };
  }

  return {
    code: codeOf(option),
    name: option.name.trim(),
    values: option.values.map((value) => ({
      code: codeOf(value),
      name: value.name.trim(),
    })),
  };
}

/** `{ color: 'red', size: 'm' }` */
export function codesOf(
  options: DraftOption[],
  valueIds: ValueIds,
): Record<string, string> {
  return Object.fromEntries(
    options.map((option) => [
      codeOf(option),
      codeOf(option.values.find(({ id }) => id === valueIds[option.id])!),
    ]),
  );
}
