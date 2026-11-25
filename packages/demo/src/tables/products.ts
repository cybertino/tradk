import { Table, many, uniqueIndex, columnsOf, uuid, string, text, decimal, boolean } from '@tradk/db';
import Categories from './categories.js';
import ProductCategories from './productCategories.js';
import ProductPrices from './productPrices.js';

/**
 * Cases:
 * - explicit database column name (`sku` key → `product_sku` column)
 * - default value (`active` defaults to `true`)
 * - unique index on a column with an explicit database name, in `constraints()`
 * - many-to-many through a join table, the other direction (`categories`)
 * - a join that isn't a foreign key, given explicitly with a callback that
 *   receives the target's columns (`prices`, matched by SKU)
 */
export default class extends Table('products') {
  id = uuid().primaryKey().$defaultFn(() => crypto.randomUUID());
  sku = string('product_sku').notNull();
  name = string().notNull();
  description = text();
  weightKg = decimal();
  active = boolean().notNull().default(true);

  categories = many(() => Categories).through(
    columnsOf(ProductCategories).productId,
    columnsOf(ProductCategories).categoryId,
  );

  prices = many(() => ProductPrices, (prices) => ({
    from: [this.sku],
    to: [prices.sku],
  }));

  protected constraints() {
    return [uniqueIndex(this.sku)];
  }
}
