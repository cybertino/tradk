import { Table, index, integer, one, primaryKey, uuid } from '@tradk/db';

import { Options } from '../../options/tables/index.js';
import { Products } from './products.table.js';

/** The options a product's variants differ by, shared ones and its own, e.g. "Color" and "Size". */
export class ProductOptions extends Table('product_options') {
  productId = uuid()
    .notNull()
    .references(() => Products, { onDelete: 'cascade' });

  optionId = uuid()
    .notNull()
    .references(() => Options);

  sortOrder = integer().notNull().default(0);

  product = one(() => Products, this.productId);
  option = one(() => Options, this.optionId);

  protected constraints() {
    return [primaryKey([this.productId, this.optionId]), index(this.optionId)];
  }
}
