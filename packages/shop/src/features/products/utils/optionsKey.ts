import type { RowOf } from '@tradk/db';

import type { FacetValues } from '../../facets/tables/index.js';

/** `ProductVariants.optionsKey`: the same for the same values. */
export function optionsKeyOf(values: RowOf<typeof FacetValues>[]): string {
  return values
    .map((value) => value.id)
    .sort()
    .join(',');
}
