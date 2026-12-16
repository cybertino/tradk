import { Table, primaryKey, index, uuid } from '@tradk/db';

import { Products } from './products.table.js';
import { FacetValues } from '../../facets/tables/index.js';

export class ProductFacetValues extends Table('product_facet_values') {
  productId = uuid()
    .notNull()
    .references(() => Products, { onDelete: 'cascade' });

  facetValueId = uuid()
    .notNull()
    .references(() => FacetValues, { onDelete: 'cascade' });

  protected constraints() {
    return [
      primaryKey([this.productId, this.facetValueId]),
      index(this.facetValueId),
    ];
  }
}
