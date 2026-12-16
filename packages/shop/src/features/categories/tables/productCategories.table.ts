import { Table, index, integer, primaryKey, uuid } from '@tradk/db';

import { Products } from '../../products/tables/index.js';
import { Categories } from './categories.table.js';

export class ProductCategories extends Table('product_categories') {
  productId = uuid()
    .notNull()
    .references(() => Products, { onDelete: 'cascade' });

  categoryId = uuid()
    .notNull()
    .references(() => Categories, { onDelete: 'cascade' });

  /** The product's place in the category. */
  sortOrder = integer().notNull().default(0);

  protected constraints() {
    return [
      primaryKey([this.productId, this.categoryId]),
      index([this.categoryId, this.sortOrder]),
    ];
  }
}
