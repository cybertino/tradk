import { Table, index, integer, one, primaryKey, uuid } from '@tradk/db';

import { ProductOptions } from '../../productOptions/tables/index.js';
import { Products } from './products.table.js';

/** The options a product's variants differ by, shared ones and its own, e.g. "Color" and "Size". */
export class ProductOptionLinks extends Table('product_option_links') {
  productId = uuid()
    .notNull()
    .references(() => Products, { onDelete: 'cascade' });

  optionId = uuid()
    .notNull()
    .references(() => ProductOptions);

  sortOrder = integer().notNull().default(0);

  product = one(() => Products, this.productId);
  option = one(() => ProductOptions, this.optionId);

  protected constraints() {
    return [primaryKey([this.productId, this.optionId]), index(this.optionId)];
  }
}
