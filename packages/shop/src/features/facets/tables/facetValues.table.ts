import { Table, one, randomUuid, uuid, string, text } from '@tradk/db';

import { Facets } from './facets.table.js';

export class FacetValues extends Table('facetValues') {
  id = uuid().primaryKey().default(randomUuid());
  name = string().notNull();
  description = text();
  facetId = uuid().references(() => Facets);

  facet = one(() => Facets, this.facetId);
}
