import { Table, many, one, uniqueIndex, columnsOf } from '@tradk/db';
import { serial, varchar, integer } from '@tradk/postgres';
import Products from './products.js';
import ProductCategories from './productCategories.js';

/**
 * Cases:
 * - database-generated key (`serial`: not null, with a default)
 * - self-reference: a nullable foreign key to the same table, no annotation
 *   needed (`references(() => Categories)`)
 * - nullable many-to-one (`parent` is `Categories | null`)
 * - one-to-many to the same table (`children`)
 * - many-to-many through a join table (`products`)
 * - unique index, in `constraints()`
 */
export default class Categories extends Table('categories') {
  id = serial().primaryKey();
  slug = varchar().notNull();
  name = varchar().notNull();
  parentId = integer().references(() => Categories);

  parent = one(() => Categories, this.parentId);
  children = many(() => Categories).inverseOf('parent');

  products = many(() => Products).through(
    columnsOf(ProductCategories).categoryId,
    columnsOf(ProductCategories).productId,
  );

  protected constraints() {
    return [uniqueIndex(this.slug)];
  }
}
