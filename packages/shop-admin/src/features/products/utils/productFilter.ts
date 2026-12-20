import type { PageLocation } from '@tradk/admin-react';

/** Which products the list shows. It's in the URL too. */
export interface ProductFilter {
  /** In a name, a slug, or a variant's SKU. */
  search: string;
  /** Only those that the shop doesn't show. */
  disabled: boolean;
  /** Only those without a variant that can be bought. */
  soldOut: boolean;
  /** Only those with these values: `material.cotton,brand.acme`. */
  facets: string;
}

export const NO_FILTER: ProductFilter = {
  search: '',
  disabled: false,
  soldOut: false,
  facets: '',
};

/** From the URL: `?search=mug&soldOut=true`. */
export function filterOf({ query }: PageLocation): ProductFilter {
  return {
    search: query.search ?? '',
    disabled: query.disabled === 'true',
    soldOut: query.soldOut === 'true',
    facets: query.facets ?? '',
  };
}

/** For the list's route. */
export function queryOf({ search, disabled, soldOut, facets }: ProductFilter) {
  return {
    search,
    active: disabled ? false : undefined,
    soldOut: soldOut || undefined,
    facetValues: facets || undefined,
  };
}
