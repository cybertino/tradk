import { Table, index, integer, one, primaryKey, uuid } from '@tradk/db';

import { Facets } from '../../facets/tables/index.js';
import { Products } from './products.table.js';

/** The facets that tell a product's variants apart, e.g. "Color" and "Size". */
export class ProductOptions extends Table('product_options') {
  productId = uuid()
    .notNull()
    .references(() => Products, { onDelete: 'cascade' });

  facetId = uuid()
    .notNull()
    .references(() => Facets);

  sortOrder = integer().notNull().default(0);

  product = one(() => Products, this.productId);
  facet = one(() => Facets, this.facetId);

  protected constraints() {
    return [
      primaryKey([this.productId, this.facetId]),
      index(this.facetId),
    ];
  }
}
