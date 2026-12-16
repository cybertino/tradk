import { Table, columnsOf, many, randomUuid, uuid, string, text, boolean } from '@tradk/db';

import { FacetValues } from '../../facets/tables/index.js';
import { ProductFacets } from './productFacets.table.js';

export class Products extends Table('products') {
  id = uuid().primaryKey().default(randomUuid());
  name = string().notNull();
  description = text();
  active = boolean().notNull().default(true);
  unavailable = boolean().notNull().default(false);

  facetValues = many(() => FacetValues).through(
    columnsOf(ProductFacets).productId,
    columnsOf(ProductFacets).facetValueId,
  );
}
