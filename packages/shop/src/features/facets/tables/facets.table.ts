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

/** A property of products, e.g. "Color": filters the catalog, and can tell a product's variants apart. */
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
