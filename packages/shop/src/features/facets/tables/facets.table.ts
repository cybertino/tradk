import {
  Table,
  integer,
  many,
  randomUuid,
  uuid,
  string,
  text,
} from '@tradk/db';

import { createdAt, updatedAt } from '../../../shared/columns/timestamps.js';
import { FacetValues } from './facetValues.table.js';

/** A property of products that the catalog is filtered by, e.g. "Material". What variants differ by are `ProductOptions`. */
export class Facets extends Table('facets') {
  id = uuid().primaryKey().default(randomUuid());
  code = string().notNull().unique();
  name = string().notNull();
  description = text();
  sortOrder = integer().notNull().default(0);
  createdAt = createdAt();
  updatedAt = updatedAt();

  values = many(() => FacetValues)
    .inverseOf('facet')
    .orderBy((value) => value.sortOrder);
}
