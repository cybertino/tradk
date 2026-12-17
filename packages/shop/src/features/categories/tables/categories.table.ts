import {
  Table,
  boolean,
  index,
  integer,
  many,
  one,
  randomUuid,
  uuid,
  string,
  text,
} from '@tradk/db';

import { createdAt, updatedAt } from '../../../shared/columns/timestamps.js';
import { Products } from '../../products/tables/index.js';
import { ProductCategories } from './productCategories.table.js';

/** A tree: categories without a parent are its roots. */
export class Categories extends Table('categories') {
  id = uuid().primaryKey().default(randomUuid());
  parentId = uuid().references(() => Categories);
  name = string().notNull();
  slug = string().notNull().unique();
  description = text();
  active = boolean().notNull().default(true);
  sortOrder = integer().notNull().default(0);
  createdAt = createdAt();
  updatedAt = updatedAt();

  parent = one(() => Categories, this.parentId);

  children = many(() => Categories)
    .orderBy(this.sortOrder)
    .inverseOf('parent');

  products = many(() => Products)
    .through(
      () => ProductCategories,
      (link) => [link.categoryId, link.productId],
    )
    .orderBy((_product, link) => link.sortOrder);

  protected constraints() {
    return [index(this.parentId)];
  }
}
