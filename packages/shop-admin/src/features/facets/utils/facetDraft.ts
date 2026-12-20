import type { BodyOf } from '../../../contract.types.js';
import type { ShopAdminRoutes } from '../../../routes.js';
import { slugOf } from '../../../utils/slugOf.js';
import type { BaseFacet } from '../facet.types.js';

/** A facet as it's being changed, before it's stored. */
export interface FacetDraft {
  name: string;
  /** Made from the name without it. */
  code?: string;
  values: DraftFacetValue[];
}

export interface DraftFacetValue {
  /** Tells the rows apart. */
  key: string;
  /** The stored value it is. */
  id?: string;
  /** Made from the name without it. A stored one keeps its own. */
  code?: string;
  name: string;
  productCount: number;
}

let lastKey = 0;

export function newFacetValue(name = ''): DraftFacetValue {
  return { key: `new-${++lastKey}`, name, productCount: 0 };
}

export function newFacet(): FacetDraft {
  return { name: '', values: [newFacetValue()] };
}

export function draftOf({ name, code, values }: BaseFacet): FacetDraft {
  return {
    name,
    code,
    values: values.map((value) => ({ ...value, key: value.id })),
  };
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

/** As it's kept after typing: without empty new values, and with "Cotton, Wool" as two. */
export function tidied(facet: FacetDraft): FacetDraft {
  return {
    ...facet,
    name: facet.name.trim(),
    values: facet.values.flatMap(separated),
  };
}

function separated(value: DraftFacetValue): DraftFacetValue[] {
  // It's only deleted with its button, and may have a comma
  if (value.id !== undefined) {
    return [{ ...value, name: value.name.trim() }];
  }

  const names = value.name
    .split(',')
    .map((name) => name.trim())
    .filter((name) => name !== '');

  return names.map((name, i) =>
    i === 0 ? { ...value, name } : newFacetValue(name),
  );
}

/** Why the facet can't be stored as it is. */
export function problemOf(facet: FacetDraft): string | undefined {
  const codes = facet.values.map(codeOf);

  if (
    codeOf(facet) === '' ||
    codes.includes('') ||
    facet.values.some(({ name }) => name === '')
  ) {
    return 'The facet and its values need names with letters or numbers.';
  }

  if (new Set(codes).size < codes.length) {
    return 'Two of its values are the same.';
  }

  return undefined;
}

/** The stored values that the draft doesn't have any more. */
export function removedValues(
  facet: BaseFacet,
  draft: FacetDraft,
): BaseFacet['values'] {
  const left = new Set(draft.values.map(({ id }) => id));

  return facet.values.filter(({ id }) => !left.has(id));
}

export function productsText(count: number): string {
  return count === 1 ? '1 product' : `${count} products`;
}

/** As `createFacet` takes it. */
export function newFacetOf(
  draft: FacetDraft,
): BodyOf<ShopAdminRoutes['createFacet']> {
  return {
    name: draft.name,
    code: codeOf(draft),
    values: draft.values.map((value) => ({
      name: value.name,
      code: codeOf(value),
    })),
  };
}

/** As `updateFacet` takes it. */
export function facetChangesOf(
  facet: BaseFacet,
  draft: FacetDraft,
): BodyOf<ShopAdminRoutes['updateFacet']> {
  const { values, ...columns } = newFacetOf(draft);

  return {
    ...columns,
    values: values.map((value, i) => ({ ...value, id: draft.values[i]!.id })),
    deletedValueIds: removedValues(facet, draft).map(({ id }) => id),
  };
}
