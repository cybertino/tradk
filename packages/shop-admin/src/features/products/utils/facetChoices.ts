import { slugOf } from '../../../utils/slugOf.js';
import type { BaseListedFacet } from '../../facets/facet.types.js';
import type { BaseProduct, BaseProductChanges } from '../product.types.js';

/** A value that a facet has, or a new one, which is added to the facet once the product is saved. */
export type FacetChoice = NonNullable<
  BaseProductChanges['facetValues']
>[number];

/** Those that a product has. */
export function choicesOf({ facetValues }: BaseProduct): FacetChoice[] {
  return facetValues.map(({ id }) => ({ id }));
}

export function isSame(one: FacetChoice, other: FacetChoice): boolean {
  if ('id' in one || 'id' in other) {
    return 'id' in one && 'id' in other && one.id === other.id;
  }

  return one.facetId === other.facetId && one.code === other.code;
}

export interface FacetOption {
  choice: FacetChoice;
  name: string;
}

/** All that can be chosen of a facet: its values, and the new ones. */
export function facetOptionsOf(
  { id: facetId, values }: BaseListedFacet,
  choices: FacetChoice[],
): FacetOption[] {
  const added = choices.flatMap((choice) =>
    'id' in choice || choice.facetId !== facetId
      ? []
      : [{ choice, name: choice.name }],
  );

  return [
    ...values.map(({ id, name }) => ({ choice: { id }, name })),
    ...added,
  ];
}

/**
 * The choices for what was typed, e.g. "Cotton, Wool". A name that the facet has already is that value. `undefined`: one
 * of them can't have a code.
 */
export function typedChoices(
  { id: facetId, values }: BaseListedFacet,
  text: string,
): FacetChoice[] | undefined {
  const names = text
    .split(',')
    .map((name) => name.trim())
    .filter((name) => name !== '');

  const choices = names.map((name): FacetChoice => {
    const code = slugOf(name);
    const existing = values.find((value) => value.code === code);

    return existing ? { id: existing.id } : { facetId, code, name };
  });

  return choices.some((choice) => 'code' in choice && choice.code === '')
    ? undefined
    : choices;
}

/** With those that aren't there yet. */
export function withChoices(
  choices: FacetChoice[],
  added: FacetChoice[],
): FacetChoice[] {
  return added.reduce(
    (all, choice) =>
      all.some((other) => isSame(other, choice)) ? all : [...all, choice],
    choices,
  );
}

export function withoutChoice(
  choices: FacetChoice[],
  choice: FacetChoice,
): FacetChoice[] {
  return choices.filter((other) => !isSame(other, choice));
}
