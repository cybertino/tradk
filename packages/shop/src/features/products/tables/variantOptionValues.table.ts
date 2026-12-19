import { Table, index, primaryKey, uuid } from '@tradk/db';

import { ProductOptionValues } from '../../productOptions/tables/index.js';
import { ProductVariants } from './productVariants.table.js';

/** The option values of variants. `ProductVariants.optionsKey` has to match them. */
export class VariantOptionValues extends Table('variant_option_values') {
  variantId = uuid()
    .notNull()
    .references(() => ProductVariants, { onDelete: 'cascade' });

  /** Not deleted with the value, which would leave variants that can't be told apart. */
  optionValueId = uuid()
    .notNull()
    .references(() => ProductOptionValues);

  protected constraints() {
    return [
      primaryKey([this.variantId, this.optionValueId]),
      index(this.optionValueId),
    ];
  }
}
