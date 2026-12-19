import {
  Table,
  integer,
  many,
  one,
  randomUuid,
  unique,
  uuid,
  string,
  text,
} from '@tradk/db';

import { createdAt, updatedAt } from '../../../shared/columns/timestamps.js';
import { ProductFacetValues, Products } from '../../products/tables/index.js';
import { Facets } from './facets.table.js';

/** A value of a facet, e.g. "Cotton". */
export class FacetValues extends Table('facet_values') {
  id = uuid().primaryKey().default(randomUuid());

  facetId = uuid()
    .notNull()
    .references(() => Facets);

  code = string().notNull();
  name = string().notNull();
  description = text();
  sortOrder = integer().notNull().default(0);
  createdAt = createdAt();
  updatedAt = updatedAt();

  facet = one(() => Facets, this.facetId);

  products = many(() => Products).through(
    () => ProductFacetValues,
    (link) => [link.facetValueId, link.productId],
  );

  protected constraints() {
    return [unique([this.facetId, this.code])];
  }
}
