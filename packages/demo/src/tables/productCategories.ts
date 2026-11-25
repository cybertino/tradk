import { Table, primaryKey, index } from '@tradk/db';
import { uuid, integer } from '@tradk/postgres';
import Products from './products.js';
import Categories from './categories.js';

/**
 * Cases:
 * - pure join table for a many-to-many relation (no relations of its own;
 *   `Products.categories` / `Categories.products` go `.through()` it)
 * - composite primary key, in `constraints()`
 * - foreign keys to a model's primary key (`references(() => Products)`)
 * - index for the reverse lookup direction
 */
export default class extends Table('product_categories') {
  productId = uuid()
    .notNull()
    .references(() => Products, { onDelete: 'cascade' });
  categoryId = integer()
    .notNull()
    .references(() => Categories, { onDelete: 'cascade' });

  protected constraints() {
    return [
      primaryKey([this.productId, this.categoryId]),
      index(this.categoryId),
    ];
  }
}
