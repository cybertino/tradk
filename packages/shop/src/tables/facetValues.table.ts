import {
  Table,
  many,
  uniqueIndex,
  columnsOf,
  randomUuid,
  uuid,
  string,
  text,
  decimal,
  boolean,
  one,
} from '@tradk/db';

import { Facets } from './facets.table.js';

export class FacetValues extends Table('facetValues') {
  id = uuid().primaryKey().default(randomUuid());
  name = string().notNull();
  description = text();
  facetId = uuid().references(() => Facets);

  facet = one(() => Facets, this.facetId);
}
