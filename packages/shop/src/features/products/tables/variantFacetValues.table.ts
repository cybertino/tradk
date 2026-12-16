import { Table, index, primaryKey, uuid } from '@tradk/db';

import { FacetValues } from '../../facets/tables/index.js';
import { ProductVariants } from './productVariants.table.js';

/** The option values of variants. `ProductVariants.optionsKey` has to match them. */
export class VariantFacetValues extends Table('variant_facet_values') {
  variantId = uuid()
    .notNull()
    .references(() => ProductVariants, { onDelete: 'cascade' });

  /** Not deleted with the value, which would leave variants that can't be told apart. */
  facetValueId = uuid()
    .notNull()
    .references(() => FacetValues);

  protected constraints() {
    return [
      primaryKey([this.variantId, this.facetValueId]),
      index(this.facetValueId),
    ];
  }
}
